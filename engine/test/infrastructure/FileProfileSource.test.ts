import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileProfileSource } from '../../src/infrastructure/FileProfileSource.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';

function hostWith(profile: string | null): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-profile-'));
    if (profile !== null) {
        writeFileSync(join(root, 'pipeline.profile'), profile);
    }
    return root;
}

const SECTION_1 = (rows: string): string => [
    '# Pipeline Profile — `news`',
    '',
    '## 1. Host inputs (consumed by the Orchestrator for placement only)',
    '',
    '| Input | Value |',
    '|-------|-------|',
    rows,
    '',
    '## 2. Active milestones',
    '',
    '| Milestone | Active | Reason if `off` |',
    '| Test paths (globs) | `not/this/**` |',
].join('\n');

describe('ENG-FR-09 — the write table reads its globs from pipeline.profile §1', () => {
    it('ENG-FR-09: docs home, test globs and production globs are read from §1 only', () => {
        const root = hostWith(SECTION_1([
            '| Documentation home | `docs/` — one workspace per capability under it (DOC-001, DOC-036) |',
            '| Test paths (globs) | `src/test/**` · `**/*.spec.ts` — writable in Blue / Red |',
            '| Production paths (globs) | `src/main/** · src/**` — writable in Green only |',
        ].join('\n')));
        const profile = new FileProfileSource(root).load();
        assert.equal(profile.docsHome, 'docs/');
        assert.deepEqual(profile.testGlobs, ['src/test/**', '**/*.spec.ts']);
        assert.deepEqual(profile.productionGlobs, ['src/main/**', 'src/**']);
    });

    it('ENG-FR-09: a missing profile, or one without the path rows, is a configuration error', () => {
        assert.throws(() => new FileProfileSource(hostWith(null)).load(), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'profile-missing';
        });
        const incomplete = hostWith(SECTION_1('| Documentation home | `docs/` |'));
        assert.throws(() => new FileProfileSource(incomplete).load(), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'profile-incomplete' && /Test paths/.test(error.message);
        });
        const placeholder = hostWith(SECTION_1([
            '| Documentation home | `{{e.g. docs/}}` |',
            '| Test paths (globs) | `src/test/**` |',
            '| Production paths (globs) | `src/main/**` |',
        ].join('\n')));
        assert.throws(() => new FileProfileSource(placeholder).load(), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'profile-incomplete' && /placeholder/.test(error.message);
        });
    });
});

describe('ENG-FR-15 — the whole profile is read for RunStart', () => {
    // ENG-FR-15-UNIT-TST-01
    it('ENG-FR-15-UNIT-TST-01: commands, ladder overrides, milestones, rule-sets and overrides are parsed; template rows are ignored', () => {
        const root = hostWith([
            '## 1. Host inputs',
            '| Input | Value |',
            '|-------|-------|',
            '| Documentation home | `docs/` |',
            '| Test paths (globs) | `src/test/**` |',
            '| Production paths (globs) | `src/main/**` |',
            '| Slice test command | `./gradlew test --tests "*{slice}*"` — run for the open slice |',
            '| Full-suite command | `./gradlew test` |',
            '| Ladder override: `<type>/` *(optional, one row per type)* | `{{e.g. testing → final}}` — {{reason}} |',
            '| Ladder override: `infra/` | `architecture → testing → final` — infra changes here carry code |',
            '## 2. Active milestones',
            '| Milestone | Active | Reason if `off` |',
            '|-----------|:------:|-----------------|',
            '| 1 · Requirements Compliance | on | |',
            '| 4 · Documentation Maintenance | off | deferred framework-wide |',
            '## 3. Active rule-sets',
            '| Rule-set | Prefix | Active | Reason if `off` |',
            '|----------|--------|:------:|-----------------|',
            '| Requirements | `REQ-` | on | |',
            '| Documentation | `DOC-` | off | no docs home yet |',
            '## 4. Per-rule overrides',
            '| Rule ID | Override | Reason |',
            '|---------|----------|--------|',
            '| `{{ARC-0xx}}` | off | {{why}} |',
            '| `ARC-130` | off | single-tenant |',
        ].join('\n'));
        const profile = new FileProfileSource(root).load();
        assert.equal(profile.sliceTestCommand, './gradlew test --tests "*{slice}*"');
        assert.equal(profile.fullSuiteCommand, './gradlew test');
        assert.deepEqual(profile.ladderOverrides, [{ branchType: 'infra', ladder: ['architecture', 'testing', 'final'], reason: 'infra changes here carry code' }]);
        assert.deepEqual(profile.milestones, [{ milestone: 1, active: true, reason: '' }, { milestone: 4, active: false, reason: 'deferred framework-wide' }]);
        assert.deepEqual(profile.ruleSets, [{ prefix: 'REQ', active: true, reason: '' }, { prefix: 'DOC', active: false, reason: 'no docs home yet' }]);
        assert.deepEqual(profile.overrides, [{ rule: 'ARC-130', override: 'off', reason: 'single-tenant' }]);
        assert.match(profile.fingerprint, /^[0-9a-f]{64}$/);
    });
});

describe('OP-V1 — pipeline.profile §7 names the host’s check command per constraint', () => {
    // VAL-FR-07-UNIT-TST-03
    it('VAL-FR-07-UNIT-TST-03: §7 rows map constraints to a command; several constraints may share one; template rows are ignored', () => {
        const root = hostWith([
            SECTION_1(['| Documentation home | `docs/` |', '| Test paths (globs) | `src/test/**` |', '| Production paths (globs) | `src/main/**` |'].join('\n')),
            '',
            '## 7. Check commands',
            '',
            '| Constraint(s) | Command |',
            '|---------------|---------|',
            '| `AR-01` · `AR-03` | `./gradlew test --tests "*ArchitectureRulesTest*"` — ArchUnit |',
            '| `AR-05` | `npx depcruise src` |',
            '| `{{AR-NN}}` | `{{command}}` |',
            '',
        ].join('\n'));
        assert.deepEqual(new FileProfileSource(root).load().checkCommands, [
            { constraints: ['AR-01', 'AR-03'], command: './gradlew test --tests "*ArchitectureRulesTest*"' },
            { constraints: ['AR-05'], command: 'npx depcruise src' },
        ]);
    });
});
