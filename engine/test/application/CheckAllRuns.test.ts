import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { CheckAllRuns } from '../../src/application/CheckAllRuns.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const model = loadRoomModel();
const clock = new FixedClock('2026-12-14T10:00:00.000Z');

// A run on `branch`, advanced until `stop` says so (every gate passes while it is built).
function run(store: InMemoryStateStore, branch: string, stop: (room: string, completed: boolean) => boolean): void {
    const git = new FixedGitRepository(branch);
    const gates = new ScriptedGateRunner();
    new InitRun(store, git, model, clock, gates, new FixedProfileSource()).execute(null);
    const advance = new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), new FixedProfileSource());
    for (let step = 0; step < 12; step += 1) {
        const snapshot = store.load(branch);
        if (snapshot === null || stop(snapshot.room, snapshot.completed)) {
            return;
        }
        advance.execute();
    }
}

describe('SKL-FR-01 — pipeline check audits every run in the tree (OP-S1)', () => {
    // SKL-FR-01-UNIT-TST-01
    it('SKL-FR-01-UNIT-TST-01: a completed run is re-checked in full; an unfinished one up to the rooms it passed; one never opened, RunStart only', () => {
        const store = new InMemoryStateStore();
        run(store, 'feature/news-feed', (_room, completed) => completed);
        run(store, 'feature/feed-order', (room) => room === 'architecture');
        new InitRun(store, new FixedGitRepository('improvement/fresh'), model, clock, (() => { const gates = new ScriptedGateRunner(); gates.script('runStart', 'GateFailed'); return gates; })(), new FixedProfileSource()).execute(null);

        const gates = new ScriptedGateRunner();
        const result = new CheckAllRuns(store, model, gates).execute();
        assert.deepEqual(result.runs.map((item) => [item.branch, item.state]), [
            ['feature/feed-order', 'in Architecture'],
            ['feature/news-feed', 'complete'],
            ['improvement/fresh', 'RunStart not passed'],
        ]);
        const names = (branch: string): Array<string> => result.runs.find((item) => item.branch === branch)?.checks.map((check) => check.name) ?? [];
        const complete = store.load('feature/news-feed')?.ladder ?? [];
        assert.deepEqual(names('feature/news-feed'), [
            'RunStart',
            ...complete.filter((room) => room !== 'final').flatMap((room) => [model.title(room), `${model.title(room)} · documentation`]),
            'Final check',
        ]);
        assert.ok(gates.calls.includes(`${complete.at(-2)}:documentation`), 'the last documentation pass is the full one');
        assert.deepEqual(names('feature/feed-order').slice(0, 1), ['RunStart']);
        assert.ok(!names('feature/feed-order').includes('Architecture'), 'the room it is in has not been passed');
        assert.ok(names('feature/feed-order').every((name) => name === 'RunStart' || !name.startsWith('Testing')));
        assert.deepEqual(names('improvement/fresh'), ['RunStart']);
        assert.equal(result.verdict, 'GatePassed');
    });

    // SKL-FR-01-UNIT-TST-02
    it('SKL-FR-01-UNIT-TST-02: one failing gate in any run fails the audit; every run is still reported; no runs passes', () => {
        const store = new InMemoryStateStore();
        run(store, 'feature/news-feed', (_room, completed) => completed);
        run(store, 'feature/feed-order', (room) => room === 'design');
        const gates = new ScriptedGateRunner();
        gates.script('design:gate', 'GateFailed');
        const result = new CheckAllRuns(store, model, gates).execute();
        assert.equal(result.verdict, 'GateFailed');
        assert.equal(result.runs.length, 2);
        assert.equal(result.runs.find((item) => item.branch === 'feature/news-feed')?.verdict, 'GateFailed', 'a merged feature broken later is caught');
        assert.equal(result.runs.find((item) => item.branch === 'feature/feed-order')?.verdict, 'GatePassed', 'design not passed yet: not asked');

        const empty = new CheckAllRuns(new InMemoryStateStore(), model, new ScriptedGateRunner()).execute();
        assert.deepEqual(empty, { verdict: 'GatePassed', runs: [] });
    });
});
