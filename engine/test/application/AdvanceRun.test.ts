import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InitRun } from '../../src/application/InitRun.ts';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EscapeRun } from '../../src/application/EscapeRun.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

describe('ENG-FR-04 — advance is the only forward move', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let gates: ScriptedGateRunner;
    let advance: AdvanceRun;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        gates = new ScriptedGateRunner();
        advance = new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), new FixedProfileSource());
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    });

    // ENG-FR-04-UNIT-TST-01
    it('ENG-FR-04-UNIT-TST-01: gate + documentation pass both GatePassed → the next room of the ladder', () => {
        clock.set('2026-12-08T09:00:00.000Z');
        const result = advance.execute();
        assert.equal(result.moved, true);
        assert.equal(result.from, 'requirements');
        assert.equal(result.to, 'design');
        assert.deepEqual(gates.calls, ['requirements:gate', 'requirements:documentation']);
        const state = store.load('feature/news-feed');
        assert.equal(state?.room, 'design');
        assert.equal(state?.roomEnteredAt, '2026-12-08T09:00:00.000Z');
        assert.equal(state?.gates.length, 3, 'RunStart at init, then the gate and the documentation pass');
    });

    // ENG-FR-04-UNIT-TST-02
    it('ENG-FR-04-UNIT-TST-02: a gate or documentation pass that is not GatePassed keeps the room', () => {
        gates.script('requirements:gate', 'NeedsConsideration');
        const first = advance.execute();
        assert.equal(first.moved, false);
        assert.equal(store.load('feature/news-feed')?.room, 'requirements');
        assert.deepEqual(gates.calls, ['requirements:gate'], 'documentation pass is not run after a failed gate');

        gates.script('requirements:gate', 'GatePassed');
        gates.script('requirements:documentation', 'GateFailed');
        const second = advance.execute();
        assert.equal(second.moved, false);
        assert.equal(store.load('feature/news-feed')?.room, 'requirements');
    });

    // ENG-FR-04-UNIT-TST-04
    it('ENG-FR-04-UNIT-TST-04: returning from an Escape re-runs every gate up to the room that was left', () => {
        advance.execute();
        advance.execute();
        advance.execute();
        assert.equal(store.load('feature/news-feed')?.room, 'testing');
        assert.equal(store.load('feature/news-feed')?.mode, 'blue');

        new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'unpublish rule missing', trigger: 'AR-07' });
        gates.calls.length = 0;

        const back = advance.execute();
        assert.equal(back.moved, true);
        assert.equal(back.to, 'testing');
        assert.deepEqual(gates.calls, [
            'requirements:gate', 'requirements:documentation',
            'design:gate', 'design:documentation',
            'architecture:gate', 'architecture:documentation',
        ]);
        const state = store.load('feature/news-feed');
        assert.equal(state?.returnTo, null);
        assert.equal(state?.escapes[0]?.returnedOn, '2026-12-07T10:00:00.000Z');
    });

    // ENG-FR-04-UNIT-TST-04
    it('ENG-FR-04-UNIT-TST-04: the re-run stops at the first in-between gate that does not pass', () => {
        advance.execute();
        advance.execute();
        new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'missing actor', trigger: null });
        gates.script('design:gate', 'GateFailed');

        const back = advance.execute();
        assert.equal(back.to, 'design');
        const state = store.load('feature/news-feed');
        assert.equal(state?.room, 'design');
        assert.equal(state?.returnTo, 'architecture', 'the return is still pending');
    });

    it('ENG-FR-04: final passes complete the run; documentation is full after testing and not run after final', () => {
        advance.execute();
        advance.execute();
        advance.execute();
        gates.calls.length = 0;
        advance.execute();
        assert.equal(store.load('feature/news-feed')?.room, 'final');
        assert.equal(store.load('feature/news-feed')?.mode, null);
        const done = advance.execute();
        assert.equal(done.completed, true);
        assert.deepEqual(gates.calls, ['testing:gate', 'testing:documentation', 'final:gate']);
        assert.throws(() => advance.execute(), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'run-complete';
        });
    });
});
