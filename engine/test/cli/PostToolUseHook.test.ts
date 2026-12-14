import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PostToolUseHook } from '../../src/cli/hooks/PostToolUseHook.ts';

function input(toolName: string, toolInput: Record<string, unknown>): string {
    return JSON.stringify({ session_id: 's', cwd: '/host', hook_event_name: 'PostToolUse', tool_name: toolName, tool_input: toolInput, tool_use_id: 't', tool_response: {} });
}

describe('HK-FR-05 — pipeline hook post-tool-use', () => {
    // HK-FR-05-UNIT-TST-01 (through the hook)
    it('HK-FR-05-UNIT-TST-01: a Bash command that wrote refused paths is reported to the agent with exit 2', () => {
        const seen: Array<string> = [];
        const hook = new PostToolUseHook((cwd, toolUseId, command) => {
            seen.push(`${cwd} ${toolUseId} ${command}`);
            return command.startsWith('touch') ? 'VIO-001 build.gradle — refused in Requirements' : null;
        });
        assert.deepEqual(hook.handle(input('Bash', { command: 'ls' })), { exitCode: 0, stdout: '', stderr: '' });
        const reported = hook.handle(input('Bash', { command: 'touch build.gradle' }));
        assert.equal(reported.exitCode, 2);
        assert.match(reported.stderr, /VIO-001 build\.gradle/);
        assert.deepEqual(hook.handle(input('Write', { file_path: '/host/x' })), { exitCode: 0, stdout: '', stderr: '' }, 'file tools were checked before they ran');
        assert.deepEqual(seen, ['/host t ls', '/host t touch build.gradle']);
    });

    // HK-FR-03-UNIT-TST-01 (post side)
    it('HK-FR-03-UNIT-TST-01: if the check itself fails, the agent is told the command went unchecked', () => {
        const hook = new PostToolUseHook(() => {
            throw new Error('state unreadable');
        });
        const reply = hook.handle(input('Bash', { command: 'ls' }));
        assert.equal(reply.exitCode, 2);
        assert.match(reply.stderr, /couldn't check.*state unreadable/);
        assert.equal(hook.handle('{').exitCode, 2);
    });
});
