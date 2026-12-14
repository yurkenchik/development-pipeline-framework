import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InitRun } from '../../src/application/InitRun.ts';
import { RecordDrift } from '../../src/application/RecordDrift.ts';
import { ShowStatus } from '../../src/application/ShowStatus.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('HK-FR-08 — pipeline drift logs a flag, never moves or blocks', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let drift: RecordDrift;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        const clock = new FixedClock('2026-12-08T10:00:00.000Z');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        drift = new RecordDrift(store, git, model, clock);
    });

    // HK-FR-08-UNIT-TST-01
    it('HK-FR-08-UNIT-TST-01: each flag adds a drift history line; status counts them; the room does not change', () => {
        const first = drift.execute('chose Redis for the feed cache', 'design');
        assert.deepEqual(first, { summary: 'chose Redis for the feed cache', belongs: 'design', count: 1 });
        drift.execute('wrote a test for failed payment', 'testing');
        const state = store.load('feature/news-feed');
        const lines = state?.history.filter((entry) => entry.event === 'drift') ?? [];
        assert.deepEqual(lines.map((entry) => entry.detail), [
            'chose Redis for the feed cache → belongs in Design',
            'wrote a test for failed payment → belongs in Testing',
        ]);
        const view = new ShowStatus(store, git, model).execute();
        assert.equal(view.drift, 2);
        assert.equal(view.room, 'requirements');
    });

    // HK-FR-08-UNIT-TST-01 (refusals)
    it('HK-FR-08-UNIT-TST-01: a flag needs a summary and a real room', () => {
        assert.throws(() => drift.execute('  ', 'design'), refusedWith('drift-needs-summary'));
        assert.throws(() => drift.execute('x', 'kitchen'), refusedWith('drift-unknown-room'));
        assert.throws(() => drift.execute('x', 'final'), refusedWith('drift-unknown-room'), 'a pass is not a room');
    });
});
