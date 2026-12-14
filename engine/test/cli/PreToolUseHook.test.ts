import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PreToolUseHook } from '../../src/cli/hooks/PreToolUseHook.ts';
import type { WriteDecision } from '../../src/domain/WriteDecision.ts';

const asked: Array<{ cwd: string; path: string }> = [];

function refuseCode(cwd: string, path: string): WriteDecision {
    asked.push({ cwd, path });
    const allowed = !path.includes('src/main');
    return { path, allowed, category: allowed ? 'fragment' : 'production', reason: allowed ? 'ok' : 'a production path, refused in Requirements' };
}

function input(toolName: string, toolInput: Record<string, unknown>): string {
    return JSON.stringify({ session_id: 's', cwd: '/host', hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput, tool_use_id: 't' });
}

const shellAsked: Array<string> = [];

function shell(cwd: string, toolUseId: string, command: string): string | null {
    shellAsked.push(`${cwd} ${toolUseId} ${command}`);
    return command.includes('escape') ? 'escape is the human’s to run' : null;
}

describe('HK-FR-01 / HK-FR-03 — pipeline hook pre-tool-use', () => {
    const hook = new PreToolUseHook(refuseCode, shell);

    // HK-FR-01-UNIT-TST-01
    it('HK-FR-01-UNIT-TST-01: Write, Edit and MultiEdit use file_path; NotebookEdit uses notebook_path', () => {
        asked.length = 0;
        hook.handle(input('Write', { file_path: '/host/docs/a/REQUIREMENTS.md', content: 'x' }));
        hook.handle(input('Edit', { file_path: 'docs/a/CONTEXT.md', old_string: 'a', new_string: 'b' }));
        hook.handle(input('MultiEdit', { file_path: '/host/docs/a/BLOCKERS.md', edits: [] }));
        hook.handle(input('NotebookEdit', { notebook_path: '/host/notebooks/x.ipynb', new_source: '' }));
        assert.deepEqual(asked, [
            { cwd: '/host', path: '/host/docs/a/REQUIREMENTS.md' },
            { cwd: '/host', path: 'docs/a/CONTEXT.md' },
            { cwd: '/host', path: '/host/docs/a/BLOCKERS.md' },
            { cwd: '/host', path: '/host/notebooks/x.ipynb' },
        ]);
    });

    // HK-FR-01-UNIT-TST-01 (other tools are not this hook's business in H1)
    it('HK-FR-01-UNIT-TST-01: a read or another tool passes without asking', () => {
        asked.length = 0;
        const reply = hook.handle(input('Read', { file_path: '/host/src/main/Feed.java' }));
        assert.deepEqual(reply, { exitCode: 0, stdout: '', stderr: '' });
        assert.deepEqual(asked, []);
    });

    // HK-FR-01-UNIT-TST-02
    it('HK-FR-01-UNIT-TST-02: allowed → silent exit 0; refused → exit 2 with the engine’s reason on stderr', () => {
        assert.deepEqual(hook.handle(input('Write', { file_path: '/host/docs/a/REQUIREMENTS.md', content: '' })), { exitCode: 0, stdout: '', stderr: '' });
        const refused = hook.handle(input('Write', { file_path: '/host/src/main/Feed.java', content: '' }));
        assert.equal(refused.exitCode, 2);
        assert.equal(refused.stdout, '');
        assert.match(refused.stderr, /^Pipeline refused writing \/host\/src\/main\/Feed\.java: a production path, refused in Requirements/);
    });

    // HK-FR-03-UNIT-TST-01
    it('HK-FR-03-UNIT-TST-01: fails closed — engine error, bad JSON, or a write tool with no path are all refused', () => {
        const broken = new PreToolUseHook(() => {
            throw new Error('unknown-state-schema: state file is from a newer engine');
        }, shell);
        const error = broken.handle(input('Edit', { file_path: '/host/docs/a.md' }));
        assert.equal(error.exitCode, 2);
        assert.match(error.stderr, /couldn't answer.*unknown-state-schema/);

        assert.equal(hook.handle('{not json').exitCode, 2);
        assert.equal(hook.handle(JSON.stringify({ tool_name: 'Write', tool_input: { file_path: 'x' } })).exitCode, 2, 'no cwd');
        const noPath = hook.handle(input('Write', { content: 'x' }));
        assert.equal(noPath.exitCode, 2);
        assert.match(noPath.stderr, /no file_path/);
    });

    // HK-FR-04-UNIT-TST-01 (through the hook)
    it('HK-FR-04-UNIT-TST-01: Bash goes to the shell guard with its tool_use_id; a refusal blocks with exit 2', () => {
        shellAsked.length = 0;
        assert.equal(hook.handle(input('Bash', { command: 'pipeline status' })).exitCode, 0);
        const refused = hook.handle(input('Bash', { command: 'pipeline escape --to design --reason x' }));
        assert.equal(refused.exitCode, 2);
        assert.match(refused.stderr, /escape is the human’s to run/);
        assert.deepEqual(shellAsked, ['/host t pipeline status', '/host t pipeline escape --to design --reason x']);
        const failing = new PreToolUseHook(refuseCode, () => {
            throw new Error('git status failed');
        });
        const closed = failing.handle(input('Bash', { command: 'ls' }));
        assert.equal(closed.exitCode, 2);
        assert.match(closed.stderr, /couldn't check.*git status failed/);
        assert.equal(hook.handle(input('Bash', {})).exitCode, 2, 'no command');
    });
});
