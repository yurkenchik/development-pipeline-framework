import type { ParsedArguments } from './ParsedArguments.ts';
import { UsageError } from './UsageError.ts';

const BOOLEAN_FLAGS: ReadonlySet<string> = new Set(['json', 'help', 'pass', 'check', 'in-progress', 'refresh', 'quiet']);

// ENG-FR-18 — `pipeline <command> [positionals] [--option value] [--json]`.
export class ArgumentParser {
    public parse(argv: ReadonlyArray<string>): ParsedArguments {
        const positionals: Array<string> = [];
        const options = new Map<string, string>();
        const flags = new Set<string>();
        for (let index = 0; index < argv.length; index += 1) {
            const token = argv[index] as string;
            if (!token.startsWith('--')) {
                positionals.push(token);
                continue;
            }
            const name = token.slice(2);
            if (BOOLEAN_FLAGS.has(name)) {
                flags.add(name);
                continue;
            }
            const value = argv[index + 1];
            if (value === undefined || value.startsWith('--')) {
                throw new UsageError(`--${name} needs a value.`);
            }
            options.set(name, value);
            index += 1;
        }
        const [command, ...rest] = positionals;
        return { command: command ?? null, positionals: rest, options, flags };
    }

    public required(parsed: ParsedArguments, name: string): string {
        const value = parsed.options.get(name);
        if (value === undefined) {
            throw new UsageError(`--${name} is required.`);
        }
        return value;
    }
}
