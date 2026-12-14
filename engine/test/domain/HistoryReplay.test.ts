import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EscapeRun } from '../../src/application/EscapeRun.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { HistoryReplay } from '../../src/domain/HistoryReplay.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BRANCH = 'feature/news-feed';

describe('CI-FR-08 — the committed run history replays through the room model (TS-09)', () => {
    const model = loadRoomModel();
    const replay = new HistoryReplay(model);
    let walked: RunSnapshot;

    beforeEach(() => {
        const store = new InMemoryStateStore();
        const git = new FixedGitRepository(BRANCH);
        const clock = new FixedClock('2026-12-10T10:00:00.000Z');
        const gates = new ScriptedGateRunner();
        new InitRun(store, git, model, clock, gates, new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), new FixedProfileSource());
        advance.execute();
        advance.execute();
        new EscapeRun(store, git, model, clock).execute({ to: 'design', reason: 'port missing', trigger: 'AR-07' });
        gates.script('design:gate', 'NeedsConsideration');
        advance.execute();
        gates.script('design:gate', 'GatePassed');
        for (let step = 0; step < 10 && store.load(BRANCH)?.completed !== true; step += 1) {
            advance.execute();
        }
        walked = store.load(BRANCH) as RunSnapshot;
    });

    // CI-FR-08-UNIT-TST-01
    it('CI-FR-08-UNIT-TST-01: a run walked by the engine — with an escape and a failed gate on the way — replays clean', () => {
        assert.equal(walked.completed, true);
        assert.deepEqual(replay.problems(walked), []);
    });

    // CI-FR-08-UNIT-TST-02
    it('CI-FR-08-UNIT-TST-02: a forged or edited history is caught', () => {
        const withoutGate = { ...walked, history: walked.history.filter((entry, index) => !(entry.event === 'gate' && index === walked.history.findIndex((line) => line.event === 'gate'))) };
        assert.match(replay.problems(withoutGate).join('\n'), /entered Design without a passed gate and documentation pass in Requirements/);

        const skipped = { ...walked, history: walked.history.map((entry) => entry.event === 'advance' && entry.room === 'design' ? { ...entry, room: 'architecture' as const } : entry) };
        assert.match(replay.problems(skipped).join('\n'), /advance to Architecture skips the ladder/);

        const forward = { ...walked, history: walked.history.map((entry) => entry.event === 'escape' ? { ...entry, room: 'testing' as const } : entry) };
        assert.match(replay.problems(forward).join('\n'), /escape to Testing is not backward/);

        const claimed = { ...walked, completed: true, history: walked.history.filter((entry) => entry.event !== 'complete') };
        assert.match(replay.problems(claimed).join('\n'), /state says completed, the history does not/);

        const unmarked = { ...walked, history: walked.history.map(({ head: _head, ...entry }) => entry) };
        assert.match(replay.problems(unmarked).join('\n'), /move without a commit mark/);
    });
});
