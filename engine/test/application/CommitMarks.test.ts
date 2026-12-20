import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EscapeRun } from '../../src/application/EscapeRun.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BRANCH = 'feature/news-feed';

describe('CI-FR-14 — room moves carry their commit (OP-C2)', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let advance: AdvanceRun;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository(BRANCH);
        clock = new FixedClock('2026-12-10T10:00:00.000Z');
        advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        git.commit('a'.repeat(40));
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    });

    // CI-FR-14-UNIT-TST-01
    it('CI-FR-14-UNIT-TST-01: init, open, advance, escape and complete record HEAD and the room the run is in after the move', () => {
        git.commit('b'.repeat(40));
        advance.execute();
        git.commit('c'.repeat(40));
        new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'rule missing', trigger: null });
        for (let step = 0; step < 10 && store.load(BRANCH)?.completed !== true; step += 1) {
            git.commit(String(step).repeat(40));
            advance.execute();
        }
        const moves = (store.load(BRANCH)?.history ?? []).filter((entry) => ['init', 'open', 'advance', 'escape', 'complete'].includes(entry.event));
        assert.deepEqual(moves.slice(0, 4).map((entry) => [entry.event, entry.head, entry.room]), [
            ['init', 'a'.repeat(40), 'requirements'],
            ['open', 'a'.repeat(40), 'requirements'],
            ['advance', 'b'.repeat(40), 'design'],
            ['escape', 'c'.repeat(40), 'requirements'],
        ]);
        assert.ok(moves.every((entry) => typeof entry.head === 'string' && entry.room !== undefined), 'every move carries a commit and a room');
        assert.deepEqual(moves.at(-1)?.event, 'complete');
        assert.deepEqual(moves.at(-1)?.room, 'final');
    });

    // CI-FR-14-UNIT-TST-02
    it('CI-FR-14-UNIT-TST-02: advance and escape refuse uncommitted work outside .pipeline/ — each room\'s work is committed inside it', () => {
        git.edit('.pipeline/evidence/feature--news-feed/requirements-compliance/narration.md');
        assert.equal(advance.execute().moved, true, '.pipeline/ is the engine\'s and may be uncommitted');

        git.edit('docs/news-feed/system-design.md', 'pipeline.profile');
        assert.throws(() => advance.execute(), (error: unknown) => error instanceof PipelineRefusal && error.code === 'uncommitted-changes'
            && /docs\/news-feed\/system-design\.md/.test(error.message) && /pipeline\.profile/.test(error.message));
        assert.throws(() => new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'x', trigger: null }),
            (error: unknown) => error instanceof PipelineRefusal && error.code === 'uncommitted-changes');
        assert.equal(store.load(BRANCH)?.room, 'design', 'nothing moved');
    });

    // ENG-FR-08-UNIT-TST-03
    it('ENG-FR-08-UNIT-TST-03: ROADMAP.md, which Final writes with the leftover parked items, is the engine\'s and may stay uncommitted; a ROADMAP.md elsewhere is room work', () => {
        git.edit('ROADMAP.md');
        assert.equal(advance.execute().moved, true, 'the move itself writes ROADMAP.md');

        git.edit('notes/ROADMAP.md');
        assert.throws(() => advance.execute(), (error: unknown) => error instanceof PipelineRefusal && error.code === 'uncommitted-changes'
            && /notes\/ROADMAP\.md/.test(error.message) && !/: ROADMAP\.md/.test(error.message));
    });
});
