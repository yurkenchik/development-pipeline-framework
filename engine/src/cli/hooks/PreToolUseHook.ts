import type { HookInput } from './HookInput.ts';
import type { HookReply } from './HookReply.ts';
import type { ShellGuard } from './ShellGuard.ts';
import type { WriteGuard } from './WriteGuard.ts';
import { HookInputParser } from './HookInputParser.ts';

// HK-FR-01 — the file tools and the field each one names its path in.
const PATH_FIELDS: ReadonlyMap<string, string> = new Map([
    ['Write', 'file_path'],
    ['Edit', 'file_path'],
    ['MultiEdit', 'file_path'],
    ['NotebookEdit', 'notebook_path'],
]);
const PASS: HookReply = { exitCode: 0, stdout: '', stderr: '' };

// HK-FR-01 / HK-FR-03 / HK-FR-04 — `pipeline hook pre-tool-use`: translates the harness's PreToolUse JSON into an engine
// question and the answer back. It decides nothing itself, and anything it can't answer is refused (HK-BR-04).
export class PreToolUseHook {
    private readonly guard: WriteGuard;
    private readonly shell: ShellGuard;
    private readonly parser = new HookInputParser();

    public constructor(guard: WriteGuard, shell: ShellGuard) {
        this.guard = guard;
        this.shell = shell;
    }

    public handle(raw: string): HookReply {
        let call: HookInput;
        try {
            call = this.parser.parse(raw);
        } catch (error: unknown) {
            return this.block(`Pipeline couldn't read the hook input, so the call is refused: ${(error as Error).message}`);
        }
        if (call.toolName === 'Bash') {
            return this.bash(call);
        }
        const field = PATH_FIELDS.get(call.toolName);
        if (field === undefined) {
            return PASS;
        }
        const path = call.toolInput[field];
        if (typeof path !== 'string' || path.length === 0) {
            return this.block(`Pipeline refused ${call.toolName}: the call has no ${field}, so it can't be checked.`);
        }
        try {
            const decision = this.guard(call.cwd, path);
            return decision.allowed ? PASS : this.block(`Pipeline refused writing ${path}: ${decision.reason}`);
        } catch (error: unknown) {
            return this.block(`Pipeline couldn't answer for ${path}, so the write is refused: ${(error as Error).message}`);
        }
    }

    private bash(call: HookInput): HookReply {
        const command = call.toolInput['command'];
        if (typeof command !== 'string' || command.length === 0) {
            return this.block('Pipeline refused Bash: the call has no command, so it can\'t be checked.');
        }
        try {
            const refusal = this.shell(call.cwd, call.toolUseId, command);
            return refusal === null ? PASS : this.block(`Pipeline refused this command: ${refusal}`);
        } catch (error: unknown) {
            return this.block(`Pipeline couldn't check this command, so it is refused: ${(error as Error).message}`);
        }
    }

    private block(message: string): HookReply {
        return { exitCode: 2, stdout: '', stderr: `${message}\n` };
    }
}
