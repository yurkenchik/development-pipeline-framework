import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EnterAlignment } from '../../src/application/EnterAlignment.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { RecordTestRun } from '../../src/application/RecordTestRun.ts';
import { StartSlice } from '../../src/application/StartSlice.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { DEFAULT_PROFILE, FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { FakeSliceInspector, InMemoryRunRecords, ScriptedCommands } from '../support/TestLoopDoubles.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('ENG-FR-16 / ENG-FR-17 / ENG-FR-10 — slices and test-run capture', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let profiles: FixedProfileSource;
    let commands: ScriptedCommands;
    let records: InMemoryRunRecords;
    let inspector: FakeSliceInspector;
    let slice: StartSlice;
    let test: RecordTestRun;

    function openOn(branch: string): void {
        git.checkout(branch);
        const gates = new ScriptedGateRunner();
        new InitRun(store, git, model, clock, gates, profiles).execute(null);
        const advance = new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), profiles);
        while (store.load(branch)?.room !== 'testing') {
            advance.execute();
        }
    }

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        profiles = new FixedProfileSource({ ...DEFAULT_PROFILE });
        commands = new ScriptedCommands();
        records = new InMemoryRunRecords();
        inspector = new FakeSliceInspector();
        slice = new StartSlice(store, git, model, inspector, clock);
        test = new RecordTestRun(store, git, model, profiles, commands, records, inspector, clock);
        openOn('feature/news-feed');
    });

    // ENG-FR-16-UNIT-TST-01
    it('ENG-FR-16-UNIT-TST-01: one slice at a time, only in Testing, only for a defined requirement', () => {
        assert.throws(() => test.execute(), refusedWith('no-open-slice'));
        assert.throws(() => slice.execute('NEWS-FR-77'), refusedWith('unknown-requirement'));
        slice.execute('NEWS-FR-01');
        assert.equal(store.load('feature/news-feed')?.slice, 'NEWS-FR-01');
        assert.throws(() => slice.execute('NEWS-FR-02'), refusedWith('slice-already-open'));
    });

    // ENG-FR-16-UNIT-TST-02
    it('ENG-FR-16-UNIT-TST-02: Blue · slice failing → Red recorded, Green opens', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        const result = test.execute();
        assert.equal(result.mode, 'green');
        assert.deepEqual(commands.ran, ['run-slice NEWS-FR-01']);
        assert.equal(records.records[0]?.passed, false);
        assert.equal(records.records[0]?.head, 'abc1234');
        assert.equal(store.load('feature/news-feed')?.slices[0]?.redRunId, records.records[0]?.id);
    });

    // ENG-FR-16-UNIT-TST-03
    it('ENG-FR-16-UNIT-TST-03: Blue · slice passing → stays Blue, "not a red run"', () => {
        slice.execute('NEWS-FR-01');
        const result = test.execute();
        assert.equal(result.mode, 'blue');
        assert.match(result.message, /not a red run/);
    });

    // ENG-FR-16-UNIT-TST-04
    it('ENG-FR-16-UNIT-TST-04: Green · slice and full suite passing → slice done', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        commands.exit('run-slice NEWS-FR-01', 0);
        const result = test.execute();
        assert.equal(result.mode, 'blue');
        assert.equal(result.slice, null);
        assert.deepEqual(commands.ran, ['run-slice NEWS-FR-01', 'run-slice NEWS-FR-01', 'run-all']);
        const done = store.load('feature/news-feed')?.slices[0];
        assert.ok(done?.doneAt !== null && done?.greenRunId !== null && done?.fullRunId !== null);
    });

    // ENG-FR-16-UNIT-TST-05
    it('ENG-FR-16-UNIT-TST-05: Green · anything else → stays Green (full suite runs only after the slice passes)', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        assert.equal(test.execute().mode, 'green');
        assert.deepEqual(commands.ran, ['run-slice NEWS-FR-01', 'run-slice NEWS-FR-01']);
        commands.exit('run-slice NEWS-FR-01', 0);
        commands.exit('run-all', 1);
        assert.equal(test.execute().mode, 'green');
    });

    // ENG-FR-16-UNIT-TST-06
    it('ENG-FR-16-UNIT-TST-06: Alignment · only from green with no open slice; ends on a full-suite pass', () => {
        assert.throws(() => new EnterAlignment(store, git, model, inspector, clock).execute(), refusedWith('alignment-needs-green'));
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        commands.exit('run-slice NEWS-FR-01', 0);
        test.execute();
        new EnterAlignment(store, git, model, inspector, clock).execute();
        assert.equal(store.load('feature/news-feed')?.mode, 'alignment');
        commands.exit('run-all', 1);
        assert.equal(test.execute().mode, 'alignment');
        commands.exit('run-all', 0);
        assert.equal(test.execute().mode, 'blue');
    });

    // VAL-FR-09-UNIT-TST-01 (the engine records what TS-04 / TS-22 compare)
    it('VAL-FR-09-UNIT-TST-01: an alignment pass records the coverage set it started from and ended on, and the green runs around it', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        commands.exit('run-slice NEWS-FR-01', 0);
        test.execute();
        const green = store.load('feature/news-feed')?.slices[0]?.fullRunId ?? null;
        new EnterAlignment(store, git, model, inspector, clock).execute();
        inspector.scan = { requirements: [{ id: 'NEWS-FR-01', tests: ['NEWS-FR-01-UNIT-TST-02'], code: ['src/main/Feed.ts:4'] }], orphans: [] };
        test.execute();
        const alignment = store.load('feature/news-feed')?.alignments[0];
        assert.deepEqual(alignment?.before, { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-UNIT-TST-01'] });
        assert.deepEqual(alignment?.after, { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-UNIT-TST-02'] });
        assert.equal(alignment?.fromRunId, green);
        assert.equal(alignment?.endRunId, records.records[records.records.length - 1]?.id);
    });

    // VAL-FR-11-UNIT-TST-02 (the engine writes the coverage map TS-20 reads)
    it('VAL-FR-11-UNIT-TST-02: every capture writes a current coverage map, naming what is uncovered', () => {
        inspector.scan = { requirements: [{ id: 'NEWS-FR-01', tests: ['NEWS-FR-01-UNIT-TST-01'], code: [] }, { id: 'NEWS-FR-02', tests: [], code: [] }], orphans: ['NEWS-FR-09'] };
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        const map = records.coverageMaps[records.coverageMaps.length - 1];
        assert.equal(map?.lastRunId, records.records[records.records.length - 1]?.id);
        assert.equal(map?.computedAt, '2026-12-07T10:00:00.000Z');
        assert.deepEqual(map?.uncovered, ['NEWS-FR-01', 'NEWS-FR-02']);
        assert.deepEqual(map?.orphans, ['NEWS-FR-09']);
    });

    // ENG-FR-10-UNIT-TST-02
    it('ENG-FR-10-UNIT-TST-02: a byte change to a slice test between the red run and a green capture → back to Blue', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        inspector.testHash = 'tests-v2';
        const result = test.execute();
        assert.equal(result.mode, 'blue');
        assert.match(result.message, /back to Blue/);
        assert.equal(store.load('feature/news-feed')?.slices[0]?.redRunId, null);
    });

    // ENG-FR-05-UNIT-TST-04 (requirement-change part, deferred from E1)
    it('ENG-FR-05-UNIT-TST-04: a slice whose requirement changed (e.g. during an Escape) goes back to Blue', () => {
        slice.execute('NEWS-FR-01');
        commands.exit('run-slice NEWS-FR-01', 1);
        test.execute();
        inspector.requirementHashes.set('NEWS-FR-01', 'req-v2');
        const result = test.execute();
        assert.equal(result.mode, 'blue');
        assert.match(result.message, /requirement changed/);
    });

    // ENG-FR-17-UNIT-TST-01
    it('ENG-FR-17-UNIT-TST-01: a fix/ branch starts in Red and needs a failing reproduction before Green', () => {
        openOn('fix/broken-login');
        assert.equal(store.load('fix/broken-login')?.mode, 'red');
        slice.execute('BUG-142');
        const passing = test.execute();
        assert.equal(passing.mode, 'red');
        commands.exit('run-slice BUG-142', 1);
        assert.equal(test.execute().mode, 'green');
    });

    // ENG-FR-17-UNIT-TST-02
    it('ENG-FR-17-UNIT-TST-02: on fix/, repro-impossible.md replaces the failing reproduction', () => {
        openOn('fix/flaky-timeout');
        slice.execute('BUG-143');
        inspector.reproImpossibleRecorded = true;
        const result = test.execute();
        assert.equal(result.mode, 'green');
        assert.match(result.message, /repro-impossible/);
        assert.equal(store.load('fix/flaky-timeout')?.slices[0]?.reproImpossible, true);
    });

    it('ENG-FR-16: test commands must be in the profile', () => {
        profiles.profile = { ...DEFAULT_PROFILE, sliceTestCommand: null };
        slice.execute('NEWS-FR-01');
        assert.throws(() => test.execute(), refusedWith('profile-incomplete'));
    });
});
