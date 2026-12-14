import type { ContextSource } from './ContextSource.ts';
import type { HookReply } from './HookReply.ts';

// HK-FR-06 / HK-FR-07 — `pipeline hook session-start | user-prompt-submit`: puts the room in front of the agent as
// additionalContext. It never blocks the human's prompt; an engine error is shown instead of hidden (HK-BR-04).
export class ContextHook {
    private readonly event: 'SessionStart' | 'UserPromptSubmit';
    private readonly source: ContextSource;
    // DST-FR-17 — a line for the person (systemMessage) and the agent; null when there is nothing to say. Never throws.
    private readonly notice: (cwd: string) => string | null;

    public constructor(event: 'SessionStart' | 'UserPromptSubmit', source: ContextSource, notice: (cwd: string) => string | null = () => null) {
        this.event = event;
        this.source = source;
        this.notice = notice;
    }

    public handle(raw: string): HookReply {
        let cwd: string;
        try {
            const input = JSON.parse(raw) as Record<string, unknown>;
            if (typeof input['cwd'] !== 'string') {
                throw new Error('expected cwd');
            }
            cwd = input['cwd'];
        } catch (error: unknown) {
            return this.reply(`Pipeline couldn't read the hook input: ${(error as Error).message}. The room is unknown; tell the human.`);
        }
        let notice: string | null = null;
        try {
            notice = this.notice(cwd);
        } catch {
            notice = null;
        }
        try {
            return this.reply(this.source(cwd), notice);
        } catch (error: unknown) {
            return this.reply(`Pipeline couldn't read the run: ${(error as Error).message}. Until it can, every write in the host is refused (fail closed); tell the human.`);
        }
    }

    private reply(context: string, notice: string | null = null): HookReply {
        const body = notice === null
            ? { hookSpecificOutput: { hookEventName: this.event, additionalContext: context } }
            : { systemMessage: notice, hookSpecificOutput: { hookEventName: this.event, additionalContext: `${context}\n\n${notice}` } };
        return { exitCode: 0, stdout: `${JSON.stringify(body)}\n`, stderr: '' };
    }
}
