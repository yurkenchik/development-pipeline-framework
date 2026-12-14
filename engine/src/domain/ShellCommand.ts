// HK-FR-04 / HK-FR-05 — what a Bash command asks of the engine. Reading shell is never complete; this reader is
// strict where it refuses (escape / resolve found anywhere, quotes and sub-shells included) and narrow where it trusts
// (engine-only = every part is a plain, agent-allowed engine call). Anything it misreads is caught by the tree diff.
const BOOLEAN_FLAGS: ReadonlySet<string> = new Set(['--json', '--help', '--pass', '--check']);
const HUMAN_ONLY: ReadonlySet<string> = new Set(['escape', 'resolve']);
const AGENT_COMMANDS: ReadonlySet<string> = new Set(['init', 'status', 'advance', 'park', 'can-write', 'gate', 'judge', 'slice', 'test', 'align', 'drift', 'hook']);
const READ_ONLY_FILTERS: ReadonlySet<string> = new Set(['cd', 'head', 'tail', 'grep', 'jq', 'sort', 'wc']);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

export class ShellCommand {
    private readonly text: string;

    public constructor(text: string) {
        this.text = text;
    }

    // HK-FR-04 — 'escape' / 'resolve' if any engine call in the command (quoted, nested or chained) is one of them.
    public humanOnlyCall(): string | null {
        const tokens = this.text.split(/[\s;&|()`'"$<>]+/).filter((token) => token.length > 0);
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
    // engine call (or a read-only filter / cd), with no redirection and no command substitution.
    public isEngineOnly(): boolean {
        if (this.text.trim().length === 0 || /[<>`]|\$\(/.test(this.text)) {
            return false;
        }
        let engineCalls = 0;
        for (const segment of this.text.split(/&&|\|\||[;|\n]/)) {
            const tokens = (segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).filter((token) => !ASSIGNMENT.test(token));
            const first = tokens[0];
            if (first === undefined) {
                return false;
            }
            if (READ_ONLY_FILTERS.has(first)) {
                continue;
            }
            const start = first === 'node' ? 1 : 0;
            const engine = tokens[start];
            if (engine === undefined || !ShellCommand.isEngine(engine)) {
                return false;
            }
            const sub = ShellCommand.subcommand(tokens, start + 1);
            if (sub === null || !AGENT_COMMANDS.has(sub)) {
                return false;
            }
            engineCalls += 1;
        }
        return engineCalls > 0;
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
