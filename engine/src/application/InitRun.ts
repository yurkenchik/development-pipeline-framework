import type { LadderOverride } from '../domain/LadderOverride.ts';
import type { RoomId } from '../domain/RoomId.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { Clock } from './ports/Clock.ts';
import type { GateRunner } from './ports/GateRunner.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRun } from '../domain/PipelineRun.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// ENG-FR-01 / ENG-FR-02 / ENG-FR-15 — opens a run on the current branch and runs ValidationRun::RunStart.
// Not passed → the run exists, but no room is open until `advance` re-runs RunStart green.
export class InitRun {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly clock: Clock;
    private readonly gates: GateRunner;
    private readonly profiles: ProfileSource;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock, gates: GateRunner, profiles: ProfileSource) {
        this.store = store;
        this.git = git;
        this.model = model;
        this.clock = clock;
        this.gates = gates;
        this.profiles = profiles;
    }

    public execute(override: LadderOverride | null): RunSnapshot {
        const branch = this.git.currentBranch();
        if (this.store.load(branch) !== null) {
            throw new PipelineRefusal('already-initialised', `A pipeline run already exists on '${branch}'.`);
        }
        const profile = this.profiles.load();
        const type = this.model.branchTypeOf(branch);
        const fromProfile = profile.ladderOverrides.find((row) => row.branchType === type);
        const ladder = override ?? (fromProfile === undefined ? null : { ladder: fromProfile.ladder as ReadonlyArray<RoomId>, reason: fromProfile.reason });
        const head = this.git.head();
        const run = PipelineRun.start(branch, this.model, this.clock.now(), ladder, head);
        run.recordRunStart(this.gates.runRunStart(run.snapshot()), profile.fingerprint, this.clock.now(), head);
        const snapshot = run.snapshot();
        this.store.save(snapshot);
        return snapshot;
    }
}
