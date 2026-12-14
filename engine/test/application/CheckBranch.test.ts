import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { CheckBranch } from '../../src/application/CheckBranch.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { StaticGeneratedFiles } from '../support/StaticGeneratedFiles.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BRANCH = 'feature/news-feed';
// C2's history checks have their own tests (CheckHistory.test.ts); here they report nothing.
const NO_HISTORY = { execute: () => [] };

describe('CI-FR-01..04 — pipeline ci: the branch verdict CI enforces', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let clock: FixedClock;
    let ciGates: ScriptedGateRunner;
    let generated: StaticGeneratedFiles;
    let check: CheckBranch;

    // A run walked to Final with every gate passing (the recorded history CI must not take on trust).
    function completeRun(): void {
        const git = new FixedGitRepository(BRANCH);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        for (let step = 0; step < 10 && store.load(BRANCH)?.completed !== true; step += 1) {
            advance.execute();
        }
        assert.equal(store.load(BRANCH)?.completed, true, 'fixture: the run reached Final');
    }

    beforeEach(() => {
        store = new InMemoryStateStore();
        clock = new FixedClock('2026-12-10T10:00:00.000Z');
        ciGates = new ScriptedGateRunner();
        generated = new StaticGeneratedFiles([]);
        check = new CheckBranch(store, model, ciGates, generated, NO_HISTORY, new FixedProfileSource());
    });

    // CI-FR-01-UNIT-TST-01
    it('CI-FR-01-UNIT-TST-01: a completed run whose checks all pass → GatePassed, with one line per check', () => {
        completeRun();
        const result = check.execute(BRANCH);
        assert.equal(result.verdict, 'GatePassed');
        assert.equal(result.skipped, false);
        assert.deepEqual(result.checks.map((item) => item.name), ['Run state', 'Violations', 'RunStart', 'Final', 'Generated files', 'Framework ref']);
        assert.ok(result.checks.every((item) => item.verdict === 'GatePassed'));
    });

    // CI-FR-02-UNIT-TST-01
    it('CI-FR-02-UNIT-TST-01: main / development skip; no committed state, an unfinished run or an unknown prefix fail', () => {
        for (const protectedBranch of ['main', 'development']) {
            const skipped = check.execute(protectedBranch);
            assert.equal(skipped.verdict, 'GatePassed');
            assert.equal(skipped.skipped, true);
            assert.deepEqual(ciGates.calls, [], 'nothing is run on a protected branch');
        }

        const missing = check.execute(BRANCH);
        assert.equal(missing.verdict, 'GateFailed');
        assert.match(missing.checks[0]?.summary ?? '', /run state not committed/);

        const unknown = check.execute('spike/try-something');
        assert.equal(unknown.verdict, 'GateFailed');
        assert.match(unknown.checks[0]?.summary ?? '', /no known type/);

        const git = new FixedGitRepository(BRANCH);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource()).execute();
        const unfinished = check.execute(BRANCH);
        assert.equal(unfinished.verdict, 'GateFailed');
        assert.match(unfinished.checks[0]?.summary ?? '', /in Design, not at Final/);
        assert.deepEqual(ciGates.calls, [], 'an unfinished run is not re-checked — it cannot merge anyway');
    });

    // CI-FR-03-UNIT-TST-01 / CI-BR-02-UNIT-TST-01
    it('CI-FR-03-UNIT-TST-01: a gate recorded as GatePassed that fails when CI re-runs it → GateFailed (CI trusts nothing it can re-check)', () => {
        completeRun();
        ciGates.script('final:gate', 'GateFailed');
        const result = check.execute(BRANCH);
        assert.equal(result.verdict, 'GateFailed');
        assert.equal(result.checks.find((item) => item.name === 'Final')?.verdict, 'GateFailed');
        assert.deepEqual(ciGates.calls, ['runStart', 'final:gate'], 'RunStart and the Final check (every ladder gate + the full documentation pass) are re-run');
    });

    // CI-FR-03-UNIT-TST-02
    it('CI-FR-03-UNIT-TST-02: anything left open fails — NeedsConsideration, and an open violation', () => {
        completeRun();
        ciGates.script('runStart', 'NeedsConsideration');
        ciGates.openItems('runStart', ['RS-03']);
        const open = check.execute(BRANCH);
        assert.equal(open.verdict, 'GateFailed');
        assert.match(open.checks.find((item) => item.name === 'RunStart')?.summary ?? '', /RS-03/);

        ciGates.script('runStart', 'GatePassed');
        ciGates.openItems('runStart', []);
        const snapshot = store.load(BRANCH);
        assert.ok(snapshot !== null);
        store.save({
            ...snapshot,
            violations: [{ id: 'VIO-001', at: '2026-12-09T10:00:00.000Z', path: 'src/main/App.ts', room: 'requirements', mode: null,
                command: 'echo x > src/main/App.ts', reason: 'production path in Requirements', status: 'open', resolution: null, resolvedOn: null }],
        });
        const violated = check.execute(BRANCH);
        assert.equal(violated.verdict, 'GateFailed');
        assert.match(violated.checks.find((item) => item.name === 'Violations')?.summary ?? '', /VIO-001/);
    });

    // CI-FR-03 — TradeOffApplied is a human-settled Should-fix: it passes, and is listed for the reviewer.
    it('CI-FR-03-UNIT-TST-03: a TradeOffApplied gate passes', () => {
        completeRun();
        ciGates.script('final:gate', 'TradeOffApplied');
        assert.equal(check.execute(BRANCH).verdict, 'GatePassed');
    });

    // CI-FR-04-UNIT-TST-01
    it('CI-FR-04-UNIT-TST-01: a stale generated file or a registry snapshot that does not match the framework → GateFailed', () => {
        completeRun();
        generated = new StaticGeneratedFiles(['.pipeline/registry.json differs from the framework registry']);
        check = new CheckBranch(store, model, ciGates, generated, NO_HISTORY, new FixedProfileSource());
        const result = check.execute(BRANCH);
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.checks.find((item) => item.name === 'Generated files')?.summary ?? '', /registry\.json differs/);
    });

    // CI-BR-04-UNIT-TST-01
    it('CI-BR-04-UNIT-TST-01: fail closed — an engine error is not turned into a verdict', () => {
        completeRun();
        const broken = new CheckBranch(store, model, ciGates, { problems: () => { throw new Error('framework checkout missing'); } }, NO_HISTORY, new FixedProfileSource());
        assert.throws(() => broken.execute(BRANCH), /framework checkout missing/);
    });
});
