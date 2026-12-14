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

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('ENG-FR-05 — escape moves backward only, with a reason', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let advance: AdvanceRun;
    let escape: EscapeRun;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        escape = new EscapeRun(store, git, model, clock);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        advance.execute();
        advance.execute();
    });

    // ENG-FR-05-UNIT-TST-01
    it('ENG-FR-05-UNIT-TST-01: forward, same-room and off-ladder targets are refused', () => {
        assert.throws(() => escape.execute({ to: 'testing', reason: 'jump ahead', trigger: null }), refusedWith('escape-not-backward'));
        assert.throws(() => escape.execute({ to: 'architecture', reason: 'stay', trigger: null }), refusedWith('escape-not-backward'));
        assert.throws(() => escape.execute({ to: 'documentation', reason: 'not a room', trigger: null }), refusedWith('escape-off-ladder'));

        git.checkout('infra/ci-cache');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        assert.throws(() => escape.execute({ to: 'requirements', reason: 'not on this ladder', trigger: null }), refusedWith('escape-off-ladder'));
        assert.equal(store.load('feature/news-feed')?.room, 'architecture');
    });

    // ENG-FR-05-UNIT-TST-02
    it('ENG-FR-05-UNIT-TST-02: an Escape without a reason is refused', () => {
        assert.throws(() => escape.execute({ to: 'design', reason: '   ', trigger: null }), refusedWith('escape-needs-reason'));
        assert.equal(store.load('feature/news-feed')?.escapes.length, 0);
    });

    // ENG-FR-05-UNIT-TST-03
    it('ENG-FR-05-UNIT-TST-03: an Escape is recorded as ESC-NNN and the left room becomes the return point', () => {
        clock.set('2026-12-09T08:00:00.000Z');
        const record = escape.execute({ to: 'design', reason: 'no flow covers unpublishing', trigger: 'AR-07' });
        assert.deepEqual(record, {
            id: 'ESC-001',
            date: '2026-12-09T08:00:00.000Z',
            from: 'architecture',
            to: 'design',
            reason: 'no flow covers unpublishing',
            trigger: 'AR-07',
            modeAtEscape: null,
            returnedOn: null,
        });
        const state = store.load('feature/news-feed');
        assert.equal(state?.room, 'design');
        assert.equal(state?.returnTo, 'architecture');

        const second = escape.execute({ to: 'requirements', reason: 'the flow gap is a missing requirement', trigger: null });
        assert.equal(second.id, 'ESC-002');
        assert.equal(second.from, 'design');
        assert.equal(store.load('feature/news-feed')?.returnTo, 'architecture', 'the furthest room left stays the return point');
    });

    // ENG-FR-05-UNIT-TST-04
    it('ENG-FR-05-UNIT-TST-04: escaping from Testing keeps the slice mode and restores it on return', () => {
        git.checkout('fix/broken-login');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        assert.equal(store.load('fix/broken-login')?.mode, 'red');
        assert.throws(() => escape.execute({ to: 'requirements', reason: 'not on a fix ladder', trigger: null }), refusedWith('escape-off-ladder'));

        git.checkout('feature/news-feed');
        advance.execute();
        assert.equal(store.load('feature/news-feed')?.mode, 'blue');
        const record = escape.execute({ to: 'design', reason: 'flow missing', trigger: null });
        assert.equal(record.modeAtEscape, 'blue');
        assert.equal(store.load('feature/news-feed')?.mode, null);
        advance.execute();
        const state = store.load('feature/news-feed');
        assert.equal(state?.room, 'testing');
        assert.equal(state?.mode, 'blue');
    });
});
