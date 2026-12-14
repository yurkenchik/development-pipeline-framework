import type { HookInput } from './HookInput.ts';
import type { HookReply } from './HookReply.ts';
import type { ShellWatcher } from './ShellWatcher.ts';
import { HookInputParser } from './HookInputParser.ts';

const PASS: HookReply = { exitCode: 0, stdout: '', stderr: '' };

// HK-FR-05 — `pipeline hook post-tool-use`: after a Bash command, reports what it wrote outside the room. The command
// already ran, so this informs and records; it can't undo. Exit 2 puts the report in front of the agent.
export class PostToolUseHook {
    private readonly watcher: ShellWatcher;
    private readonly parser = new HookInputParser();

    public constructor(watcher: ShellWatcher) {
        this.watcher = watcher;
    }

    public handle(raw: string): HookReply {
        let call: HookInput;
        try {
            call = this.parser.parse(raw);
        } catch (error: unknown) {
            return this.block(`Pipeline couldn't read the hook input, so this command went unchecked: ${(error as Error).message}. Tell the human.`);
        }
        const command = call.toolInput['command'];
        if (call.toolName !== 'Bash' || typeof command !== 'string') {
            return PASS;
        }
        try {
            const report = this.watcher(call.cwd, call.toolUseId, command);
            return report === null ? PASS : this.block(report);
        } catch (error: unknown) {
            return this.block(`Pipeline couldn't check what this command changed: ${(error as Error).message}. Tell the human.`);
        }
    }

    private block(message: string): HookReply {
        return { exitCode: 2, stdout: '', stderr: `${message}\n` };
    }
}
