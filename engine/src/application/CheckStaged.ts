import type { RoomMark } from '../domain/RoomMark.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StagedChange } from './ports/StagedChange.ts';
import type { StateStore } from './ports/StateStore.ts';
import { CommitRooms } from '../domain/CommitRooms.ts';
import { FrameworkWiring } from '../domain/FrameworkWiring.ts';
import { RequirementsColumns } from '../domain/RequirementsColumns.ts';
import { HookBranch } from './HookBranch.ts';

const STAGED = 'staged';

// CI-FR-11 — pre-commit: the staged paths asked of the room the run is in now, by the same rules CI applies to each
// commit (CommitRooms, CI-BR-03). A merge is left to CI, which checks only its conflict resolutions. On an infra/ branch
// without a run, the framework's wiring is an upgrade and passes, as in CI (DST-FR-10, B10).
export class CheckStaged {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly profiles: ProfileSource;
    private readonly staged: StagedChange;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, profiles: ProfileSource, staged: StagedChange) {
        this.store = store;
        this.git = git;
        this.model = model;
        this.profiles = profiles;
        this.staged = staged;
    }

    public execute(): Array<string> {
        const branch = this.git.currentBranch();
        const kind = new HookBranch(this.model).classify(branch);
        if (kind === 'skip' || this.staged.merging()) {
            return [];
        }
        if (kind !== 'work') {
            return [kind];
        }
        const run = this.store.load(branch);
        const type = this.model.branchTypeOf(branch);
        const shape = run ?? { branch, branchType: type, ladder: this.model.ladderOf(type) };
        const rooms = new CommitRooms(this.model, this.profiles.load(), { branchSlug: branch.replaceAll('/', '--'), branchType: shape.branchType, ladder: shape.ladder });
        const upgrade = run === null && FrameworkWiring.carriesUpgrade(branch);
        const commit = { sha: STAGED, paths: this.staged.paths().filter((path) => !upgrade || !FrameworkWiring.includes(path)) };
        const problems = rooms.problems([commit], this.marks(run), (_commit, path) => {
            const before = this.staged.headFile(path);
            const after = this.staged.stagedFile(path);
            return before === null || after === null ? [after === null ? 'was deleted' : 'was created'] : new RequirementsColumns().changesOutsideStatus(before, after);
        });
        if (run === null && problems.length > 0) {
            return [`no pipeline run on '${branch}' — run 'pipeline init'`, ...problems];
        }
        return problems;
    }

    // The run's present position as a single mark before the staged commit.
    private marks(run: RunSnapshot | null): ReadonlyArray<RoomMark> {
        if (run === null || !run.opened) {
            return [];
        }
        return [{ event: run.completed ? 'complete' : 'open', position: -1, room: run.room }];
    }
}
