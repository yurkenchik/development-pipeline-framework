import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InstallHooks } from '../../src/application/InstallHooks.ts';
import { HookSettings } from '../../src/domain/HookSettings.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import { FileClaudeSettings } from '../../src/infrastructure/FileClaudeSettings.ts';
import { HooksInstalledEvaluator } from '../../src/infrastructure/evaluators/HooksInstalledEvaluator.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';

const settings = new HookSettings((event) => `node "/fw/engine/src/cli/cli.ts" hook ${event}`);

function install(root: string): InstallHooks {
    return new InstallHooks(new FileClaudeSettings(root, 'settings.json'), new FileClaudeSettings(root, 'settings.local.json'), settings);
}

describe('HK-FR-09 / HK-FR-10 — installing the hooks into the host, and RunStart checking them', () => {
    // HK-FR-09-UNIT-TST-01 (the real file)
    it('HK-FR-09-UNIT-TST-01: creates .claude/settings.json, keeps an existing one’s keys, and never overwrites a file it can’t parse', () => {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-hooks-'));
        assert.deepEqual(install(root).check().length, 4);
        assert.equal(install(root).install(), true);
        assert.equal(install(root).install(), false, 'second run changes nothing');
        assert.deepEqual(install(root).check(), []);
        const written = JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8')) as Record<string, unknown>;
        assert.ok('hooks' in written);

        const other = mkdtempSync(join(tmpdir(), 'pipeline-hooks-'));
        mkdirSync(join(other, '.claude'));
        writeFileSync(join(other, '.claude', 'settings.json'), '{ "model": "opus", }');
        assert.throws(() => install(other).install(), (error: unknown) => error instanceof PipelineRefusal && error.code === 'invalid-settings');
        assert.equal(readFileSync(join(other, '.claude', 'settings.json'), 'utf8'), '{ "model": "opus", }');
        assert.equal(existsSync(join(other, '.claude', 'settings.local.json')), false);
    });

    // HK-FR-10-UNIT-TST-01
    it('HK-FR-10-UNIT-TST-01: RS-06 fails RunStart until the hooks are installed, and names what is missing', () => {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-hooks-'));
        const rs06 = new HooksInstalledEvaluator(settings);
        assert.equal(rs06.constraintId, 'RS-06');
        assert.equal(rs06.kind, 'mechanical');
        const context: EvaluationContext = { hostRoot: root, branchSlug: 'feature--x', run: {} as never, docsHome: 'docs', full: false, profile: DEFAULT_PROFILE };
        const missing = rs06.evaluate(context);
        assert.equal(missing.verdict, 'GateFailed');
        assert.match(missing.detail, /PreToolUse.*missing.*pipeline hooks install/);
        install(root).install();
        assert.deepEqual(rs06.evaluate(context), { verdict: 'GatePassed', detail: '' });

        const manifest = JSON.parse(readFileSync(new URL('../../data/constraints.json', import.meta.url), 'utf8')) as { constraints: Array<{ id: string }> };
        assert.equal(manifest.constraints.length, 95, 'OP-H4 — 97 → 95 (RC-08 retired, FW-DEC-45; RC-07 retired, FW-DEC-46)');
        assert.deepEqual(manifest.constraints.find((constraint) => constraint.id === 'RS-06'), {
            id: 'RS-06', milestone: 0, gate: 'RunStart', severity: 'Blocking', title: 'The harness hooks are installed', rules: [], kinds: ['mechanical'],
            layer: '1 (without the hooks there is no Layer 1, so the run does not open)',
        });
    });
});
