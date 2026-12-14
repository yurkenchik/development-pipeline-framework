import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunRecord } from '../domain/RunRecord.ts';
import type { TestingMode } from '../domain/TestingMode.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { RunRecordStore } from './ports/RunRecordStore.ts';
import type { SliceInspector } from './ports/SliceInspector.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { TestCommandRunner } from './ports/TestCommandRunner.ts';
import type { TestRunResult } from './TestRunResult.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { CoverageSets } from '../domain/CoverageSets.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-16 — `pipeline test`: runs the profile's commands, records each run, and lets the run aggregate move the mode.
// The slice command runs first; the full suite only in Green after the slice passed, or in Alignment.
export class RecordTestRun {
    private readonly runs: RunRepository;
    private readonly profiles: ProfileSource;
    private readonly commands: TestCommandRunner;
    private readonly records: RunRecordStore;
    private readonly inspector: SliceInspector;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, profiles: ProfileSource, commands: TestCommandRunner,
        records: RunRecordStore, inspector: SliceInspector, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.profiles = profiles;
        this.commands = commands;
        this.records = records;
        this.inspector = inspector;
        this.clock = clock;
    }

    public execute(): TestRunResult {
        const run = this.runs.current();
        const state = run.snapshot();
        const slug = state.branch.replaceAll('/', '--');
        const mode = state.mode ?? 'blue';
        const captured: Array<RunRecord> = [];
        let sliceRecord: RunRecord | null = null;
        let fullRecord: RunRecord | null = null;

        if (state.room !== 'testing' || !state.opened) {
            throw new PipelineRefusal('not-in-testing', 'Test runs are captured in the Testing room only.');
        }
        const profile = this.profiles.load();
        if (mode !== 'alignment') {
            if (state.slice === null) {
                throw new PipelineRefusal('no-open-slice', "No open slice. Run 'pipeline slice start <requirement-id>' first.");
            }
            if (profile.sliceTestCommand === null) {
                throw new PipelineRefusal('profile-incomplete', "pipeline.profile §1 has no 'Slice test command'.");
            }
            sliceRecord = this.capture(slug, state.branch, state.slice, mode, 'slice', profile.sliceTestCommand.replaceAll('{slice}', state.slice), captured);
        }
        const needsFull = mode === 'alignment' || (mode === 'green' && sliceRecord?.passed === true);
        if (needsFull) {
            if (profile.fullSuiteCommand === null) {
                throw new PipelineRefusal('profile-incomplete', "pipeline.profile §1 has no 'Full-suite command'.");
            }
            fullRecord = this.capture(slug, state.branch, state.slice, mode, 'full', profile.fullSuiteCommand, captured);
        }
        const scan = this.inspector.coverage();
        const message = run.recordCapture({
            sliceRunId: sliceRecord?.id ?? null,
            slicePassed: sliceRecord?.passed ?? null,
            fullRunId: fullRecord?.id ?? null,
            fullPassed: fullRecord?.passed ?? null,
            sliceTestHash: state.slice === null ? null : this.inspector.testFilesHash(state.slice),
            requirementHash: state.slice === null ? null : this.inspector.requirementHash(state.slice),
            reproImpossible: this.inspector.reproImpossible(slug),
            coverage: CoverageSets.of(scan),
        }, this.clock.now());
        this.runs.save(run);
        // VAL-FR-11 · TS-20 — the map is rewritten on every capture, so it is never older than the last run.
        this.records.saveCoverageMap(slug, {
            ...scan,
            computedAt: this.clock.now(),
            lastRunId: captured[captured.length - 1]?.id ?? null,
            uncovered: scan.requirements.filter((requirement) => requirement.tests.length === 0 || requirement.code.length === 0).map((requirement) => requirement.id),
        });
        const after = run.snapshot();
        return { records: captured, mode: after.mode, slice: after.slice, message };
    }

    private capture(slug: string, branch: string, slice: string | null, mode: TestingMode, kind: 'slice' | 'full', command: string, captured: Array<RunRecord>): RunRecord {
        const result = this.commands.run(command);
        const record: RunRecord = {
            id: `RUN-${String(this.records.list(slug).length + 1).padStart(3, '0')}`,
            at: this.clock.now(),
            branch,
            slice,
            mode,
            kind,
            command,
            exitCode: result.exitCode,
            passed: result.exitCode === 0,
            outputTail: result.outputTail,
            head: this.inspector.head(),
            sliceTestHash: slice === null ? null : this.inspector.testFilesHash(slice),
        };
        this.records.save(slug, record);
        captured.push(record);
        return record;
    }
}
