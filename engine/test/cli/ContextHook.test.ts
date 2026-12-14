import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ContextHook } from '../../src/cli/hooks/ContextHook.ts';

function parse(stdout: string): { hookSpecificOutput: { hookEventName: string; additionalContext: string } } {
    return JSON.parse(stdout) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } };
}

describe('HK-FR-06 / HK-FR-07 — pipeline hook session-start | user-prompt-submit', () => {
    // HK-FR-06-UNIT-TST-01 (hook shape)
    it('HK-FR-06-UNIT-TST-01: the context goes out as additionalContext for the event, exit 0', () => {
        const asked: Array<string> = [];
        const hook = new ContextHook('SessionStart', (cwd) => {
            asked.push(cwd);
            return 'Pipeline room: Requirements';
        });
        const reply = hook.handle(JSON.stringify({ session_id: 's', cwd: '/host', hook_event_name: 'SessionStart', source: 'startup' }));
        assert.equal(reply.exitCode, 0);
        assert.equal(reply.stderr, '');
        assert.deepEqual(parse(reply.stdout), { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'Pipeline room: Requirements' } });
        assert.deepEqual(asked, ['/host']);
    });

    // HK-FR-07-UNIT-TST-01 (an engine error is shown, never hidden; the prompt is not blocked)
    it('HK-FR-07-UNIT-TST-01: an engine error becomes the context, so the agent knows writes are refused', () => {
        const hook = new ContextHook('UserPromptSubmit', () => {
            throw new Error('unknown-state-schema: newer engine');
        });
        const reply = hook.handle(JSON.stringify({ cwd: '/host', prompt: 'hi' }));
        assert.equal(reply.exitCode, 0);
        const context = parse(reply.stdout).hookSpecificOutput;
        assert.equal(context.hookEventName, 'UserPromptSubmit');
        assert.match(context.additionalContext, /couldn't read the run.*unknown-state-schema.*refused/s);
        const bad = parse(hook.handle('{nope').stdout).hookSpecificOutput.additionalContext;
        assert.match(bad, /couldn't read the hook input/);
    });
});
