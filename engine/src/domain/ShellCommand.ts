// HK-FR-04 / HK-FR-05 — what a Bash command asks of the engine. Reading shell is never complete; this reader is
// strict where it refuses (escape / resolve / approve found anywhere, quotes and sub-shells included — heredoc bodies excepted,
// they are text) and narrow where it trusts (engine-only = every part is a plain, agent-allowed engine call). Anything
// it misreads is caught by the tree diff.
const BOOLEAN_FLAGS: ReadonlySet<string> = new Set(['--json', '--help', '--pass', '--check']);
const HUMAN_ONLY: ReadonlySet<string> = new Set(['escape', 'resolve', 'approve']);
const AGENT_COMMANDS: ReadonlySet<string> = new Set(['init', 'status', 'advance', 'park', 'can-write', 'gate', 'judge', 'slice', 'test', 'align', 'drift', 'hook']);
// Filters that only read their input or print: none of them writes a file without a redirection, which is refused anyway.
const READ_ONLY_FILTERS: ReadonlySet<string> = new Set(['cd', 'head', 'tail', 'grep', 'jq', 'sort', 'wc', 'cut', 'cat', 'uniq', 'tr', 'nl', 'column', 'echo', 'true']);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
// Redirections that write no file: stream duplication (2>&1, >&2) and discarding to /dev/null.
const HARMLESS_REDIRECT = /^(?:\d?>&\d|&?\d?>{1,2}\s*\/dev\/null\b)/;
const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g;
const SHELLS = /(?:^|[\s;&|(/])(?:sh|bash|zsh|dash|ksh|fish|eval|xargs|source|\.)(?=\s|$)/;

interface Reading {
    readonly segments: ReadonlyArray<string>;
    readonly problem: string | null;
}

export class ShellCommand {
    private readonly text: string;

    public constructor(text: string) {
        this.text = text;
    }

    // HK-FR-04 — 'escape' / 'resolve' / 'approve' if any engine call in the command (quoted, nested or chained) is one of them.
    public humanOnlyCall(): string | null {
        const tokens = ShellCommand.withoutHeredocBodies(this.text).split(/[\s;&|()`'"$<>]+/).filter((token) => token.length > 0);
        for (let index = 0; index < tokens.length; index += 1) {
            if (!ShellCommand.isEngine(tokens[index] as string)) {
                continue;
            }
            const sub = ShellCommand.subcommand(tokens, index + 1);
            if (sub !== null && HUMAN_ONLY.has(sub)) {
                return sub;
            }
        }
        return null;
    }

    // HK-FR-05 — true when the command may legitimately change engine-owned files: every segment is an agent-allowed
    // engine call (or a read-only filter / cd), with no file redirection and no command substitution.
    public isEngineOnly(): boolean {
        return this.whyNotEngineOnly() === null;
    }

    // HK-FR-05 — why the command is not read as engine-only (shown with a violation); null when it is.
    public whyNotEngineOnly(): string | null {
        if (this.text.trim().length === 0) {
            return 'the command is empty';
        }
        const reading = ShellCommand.read(this.text);
        if (reading.problem !== null) {
            return reading.problem;
        }
        let engineCalls = 0;
        for (const segment of reading.segments) {
            const tokens = (segment.match(/"(?:[^"\\]|\\.)*"|'[^']*'|\S+/g) ?? []).filter((token) => !ASSIGNMENT.test(token) && !HARMLESS_REDIRECT.test(token));
            const first = tokens[0];
            if (first === undefined) {
                return 'it has an empty part';
            }
            if (READ_ONLY_FILTERS.has(first)) {
                continue;
            }
            const start = first === 'node' ? 1 : 0;
            const engine = tokens[start];
            if (engine === undefined || !ShellCommand.isEngine(engine)) {
                return `'${first}' is neither an engine call nor a read-only filter (${[...READ_ONLY_FILTERS].join(', ')})`;
            }
            const sub = ShellCommand.subcommand(tokens, start + 1);
            if (sub === null || !AGENT_COMMANDS.has(sub)) {
                return `'pipeline ${sub ?? ''}' is not an agent engine command`;
            }
            engineCalls += 1;
        }
        return engineCalls > 0 ? null : 'it makes no engine call';
    }

    // Splits on ; | & && || and newlines outside quotes; notes a file redirection or a command substitution.
    private static read(text: string): Reading {
        const segments: Array<string> = [];
        let current = '';
        let quote: '"' | "'" | null = null;
        for (let index = 0; index < text.length; index += 1) {
            const char = text[index] as string;
            const rest = text.slice(index);
            if (quote === "'") {
                quote = char === "'" ? null : quote;
                current += char;
                continue;
            }
            if (char === '\\') {
                current += rest.slice(0, 2);
                index += 1;
                continue;
            }
            if (char === '`' || rest.startsWith('$(')) {
                return { segments, problem: 'it uses command substitution' };
            }
            if (quote === '"') {
                quote = char === '"' ? null : quote;
                current += char;
                continue;
            }
            if (char === '"' || char === "'") {
                quote = char;
                current += char;
                continue;
            }
            if (char === '<' || /^(?:&|\d)?>/.test(rest)) {
                const harmless = char === '<' ? null : HARMLESS_REDIRECT.exec(rest);
                if (harmless === null) {
                    return { segments, problem: 'it redirects into or out of a file' };
                }
                current += ` ${harmless[0].replace(/\s+/g, '')} `;
                index += harmless[0].length - 1;
                continue;
            }
            const operator = /^(?:&&|\|\||[;|&\n])/.exec(rest);
            if (operator !== null) {
                segments.push(current);
                current = '';
                index += operator[0].length - 1;
                continue;
            }
            current += char;
        }
        if (quote !== null) {
            return { segments, problem: 'it has an unclosed quote' };
        }
        segments.push(current);
        return { segments, problem: null };
    }

    // A heredoc's body is text fed to a command, not a command: an engine call written into a file is no call.
    private static withoutHeredocBodies(text: string): string {
        const kept: Array<string> = [];
        let delimiter: string | null = null;
        for (const line of text.split('\n')) {
            if (delimiter !== null) {
                if (line.trim() === delimiter) {
                    delimiter = null;
                }
                continue;
            }
            kept.push(line);
            const found = [...line.matchAll(HEREDOC)].at(-1);
            // A heredoc fed to a shell is commands, not text: keep reading its body.
            delimiter = found === undefined || SHELLS.test(line) ? null : (found[2] as string);
        }
        return kept.join('\n');
    }

    private static isEngine(token: string): boolean {
        return token === 'pipeline' || token.endsWith('/pipeline') || token === 'cli.ts' || token.endsWith('/cli.ts');
    }

    private static subcommand(tokens: ReadonlyArray<string>, from: number): string | null {
        let index = from;
        while (index < tokens.length && (tokens[index] as string).startsWith('--')) {
            index += BOOLEAN_FLAGS.has(tokens[index] as string) ? 1 : 2;
        }
        return tokens[index] ?? null;
    }
}
