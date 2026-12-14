import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HookSettings } from '../../src/domain/HookSettings.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';

const ENGINE = '/fw/engine/src/cli/cli.ts';
const hooks = new HookSettings((event) => `node "${ENGINE}" hook ${event} --root "$CLAUDE_PROJECT_DIR"`);

function commandsOf(settings: Record<string, unknown>, event: string): Array<string> {
    const groups = (settings['hooks'] as Record<string, Array<{ hooks: Array<{ command: string }> }>>)[event] ?? [];
    return groups.flatMap((group) => group.hooks.map((hook) => hook.command));
}

describe('HK-FR-09 — the four hook entries in .claude/settings.json', () => {
    // HK-FR-09-UNIT-TST-01
    it('HK-FR-09-UNIT-TST-01: install adds the four entries and keeps every other setting and hook', () => {
        const existing = {
            permissions: { allow: ['Bash(npm test)'] },
            hooks: { PostToolUse: [{ matcher: 'Write|Edit', hooks: [{ type: 'command', command: 'npx prettier --write' }] }] },
        };
        const merged = hooks.merge(existing);
        assert.deepEqual(merged['permissions'], { allow: ['Bash(npm test)'] });
        const all = merged['hooks'] as Record<string, Array<{ matcher?: string; hooks: Array<{ type: string; command: string }> }>>;
        assert.deepEqual(all['PreToolUse'], [{ matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash', hooks: [{ type: 'command', command: `node "${ENGINE}" hook pre-tool-use --root "$CLAUDE_PROJECT_DIR"` }] }]);
        assert.deepEqual(commandsOf(merged, 'PostToolUse'), ['npx prettier --write', `node "${ENGINE}" hook post-tool-use --root "$CLAUDE_PROJECT_DIR"`]);
        assert.equal(all['PostToolUse']?.[1]?.matcher, 'Bash');
        assert.deepEqual(commandsOf(merged, 'SessionStart'), [`node "${ENGINE}" hook session-start --root "$CLAUDE_PROJECT_DIR"`]);
        assert.deepEqual(commandsOf(merged, 'UserPromptSubmit'), [`node "${ENGINE}" hook user-prompt-submit --root "$CLAUDE_PROJECT_DIR"`]);
        assert.deepEqual(existing.hooks.PostToolUse.length, 1, 'the input is not mutated');
    });

    // HK-FR-09-UNIT-TST-02
    it('HK-FR-09-UNIT-TST-02: install is idempotent, and replaces an entry pointing at another engine instead of adding a second', () => {
        const once = hooks.merge({});
        assert.deepEqual(hooks.merge(once), once);
        const moved = new HookSettings((event) => `node "/old/engine/src/cli/cli.ts" hook ${event}`).merge({});
        const fixed = hooks.merge(moved);
        assert.deepEqual(fixed, once);
        assert.throws(() => hooks.merge({ hooks: { PreToolUse: 'nope' } }), (error: unknown) => error instanceof PipelineRefusal && error.code === 'invalid-settings');
    });

    // HK-FR-09-UNIT-TST-03
    it('HK-FR-09-UNIT-TST-03: check names each missing entry, one that points elsewhere, and hooks switched off', () => {
        assert.deepEqual(hooks.problems({}, null), [
            'SessionStart: missing', 'UserPromptSubmit: missing', 'PreToolUse (Write|Edit|MultiEdit|NotebookEdit|Bash): missing', 'PostToolUse (Bash): missing',
        ]);
        const installed = hooks.merge({});
        assert.deepEqual(hooks.problems(installed, null), []);
        const elsewhere = new HookSettings((event) => `node "/old/cli.ts" hook ${event}`).merge({});
        assert.match(hooks.problems(elsewhere, null)[0] ?? '', /^SessionStart: points at another engine: node "\/old\/cli\.ts" hook session-start$/);
        const narrowed = hooks.merge({});
        (narrowed['hooks'] as Record<string, Array<{ matcher?: string }>>)['PreToolUse']![0]!.matcher = 'Write';
        assert.deepEqual(hooks.problems(narrowed, null), ['PreToolUse (Write|Edit|MultiEdit|NotebookEdit|Bash): missing']);
        assert.deepEqual(hooks.problems({ ...installed, disableAllHooks: true }, null), ['disableAllHooks is on in .claude/settings.json']);
        assert.deepEqual(hooks.problems(installed, { disableAllHooks: true }), ['disableAllHooks is on in .claude/settings.local.json']);
    });
});
