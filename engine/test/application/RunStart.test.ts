import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EscapeRun } from '../../src/application/EscapeRun.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { ParkItem } from '../../src/application/ParkItem.ts';
import { ShowStatus } from '../../src/application/ShowStatus.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { WritePolicy } from '../../src/domain/WritePolicy.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { DEFAULT_PROFILE, FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('ENG-FR-15 — ValidationRun::RunStart guards every run', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let gates: ScriptedGateRunner;
    let profiles: FixedProfileSource;
    let advance: AdvanceRun;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        gates = new ScriptedGateRunner();
        profiles = new FixedProfileSource({ ...DEFAULT_PROFILE });
        advance = new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), profiles);
    });

    // ENG-FR-15-UNIT-TST-02
    it('ENG-FR-15-UNIT-TST-02: init runs RunStart; not passed → the run exists but no room is open', () => {
        gates.script('runStart', 'GateFailed');
        const snapshot = new InitRun(store, git, model, clock, gates, profiles).execute(null);
        assert.equal(snapshot.opened, false);
        assert.deepEqual(gates.calls, ['runStart']);
        assert.equal(new ShowStatus(store, git, model).execute().opened, false);
        assert.throws(() => new ParkItem(store, git, model, clock).execute({ item: 'x', belongsTo: 'design', raisedBy: 'agent' }), refusedWith('run-not-open'));
        assert.throws(() => new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'x', trigger: null }), refusedWith('run-not-open'));

        const policy = new WritePolicy(model, DEFAULT_PROFILE);
        const context = { branchSlug: 'feature--news-feed', branchType: 'feature' as const, ladder: snapshot.ladder, room: snapshot.room, mode: null, completed: false, opened: false };
        assert.equal(policy.decide(context, 'docs/news-feed/REQUIREMENTS.md').allowed, false);
        assert.equal(policy.decide(context, 'pipeline.profile').allowed, true);
        assert.equal(policy.decide(context, '.pipeline/evidence/feature--news-feed/run-start/notes.md').allowed, true);
    });

    // ENG-FR-15-UNIT-TST-03
    it('ENG-FR-15-UNIT-TST-03: advance re-runs RunStart until it passes, then opens the entry room — no room gate runs on that step', () => {
        gates.script('runStart', 'GateFailed');
        new InitRun(store, git, model, clock, gates, profiles).execute(null);
        assert.equal(advance.execute().moved, false);
        gates.script('runStart', 'GatePassed');
        gates.calls.length = 0;
        const opened = advance.execute();
        assert.equal(opened.moved, true);
        assert.equal(opened.to, 'requirements');
        assert.deepEqual(gates.calls, ['runStart']);
        assert.equal(store.load('feature/news-feed')?.opened, true);
    });

    // ENG-FR-15-UNIT-TST-04
    it('ENG-FR-15-UNIT-TST-04: a changed profile re-runs RunStart and every gate already passed before the current room’s gate', () => {
        new InitRun(store, git, model, clock, gates, profiles).execute(null);
        advance.execute();
        advance.execute();
        assert.equal(store.load('feature/news-feed')?.room, 'architecture');
        profiles.profile = { ...DEFAULT_PROFILE, fingerprint: 'profile-v2' };
        gates.calls.length = 0;
        advance.execute();
        assert.deepEqual(gates.calls, [
            'runStart',
            'requirements:gate', 'requirements:documentation',
            'design:gate', 'design:documentation',
            'architecture:gate', 'architecture:documentation',
        ]);
        assert.equal(store.load('feature/news-feed')?.profileFingerprint, 'profile-v2');

        profiles.profile = { ...DEFAULT_PROFILE, fingerprint: 'profile-v3' };
        gates.script('design:gate', 'GateFailed');
        const stopped = advance.execute();
        assert.equal(stopped.moved, false);
        assert.equal(store.load('feature/news-feed')?.room, 'testing', 'the room stays; the failing earlier gate is reported');
        assert.equal(store.load('feature/news-feed')?.profileFingerprint, 'profile-v2', 'not accepted until every re-run passes');
    });

    // ENG-FR-01-UNIT-TST-03 (from the profile)
    it('ENG-FR-01-UNIT-TST-03: a ladder override comes from the profile, with its reason', () => {
        git.checkout('infra/ci-cache');
        profiles.profile = { ...DEFAULT_PROFILE, ladderOverrides: [{ branchType: 'infra', ladder: ['architecture', 'testing', 'final'], reason: 'infra changes here carry code' }] };
        const snapshot = new InitRun(store, git, model, clock, gates, profiles).execute(null);
        assert.deepEqual([...snapshot.ladder], ['architecture', 'testing', 'final']);
        assert.equal(snapshot.ladderOverrideReason, 'infra changes here carry code');
    });
});
