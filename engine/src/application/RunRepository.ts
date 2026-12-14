import type { RoomModel } from '../domain/RoomModel.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRun } from '../domain/PipelineRun.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// ENG-FR-02 — loads the current branch's run, or refuses with "init first".
export class RunRepository {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel) {
        this.store = store;
        this.git = git;
        this.model = model;
    }

    public current(): PipelineRun {
        const branch = this.git.currentBranch();
        const snapshot = this.store.load(branch);
        if (snapshot === null) {
            throw new PipelineRefusal('not-initialised', `No pipeline run on '${branch}'. Run 'pipeline init' first.`);
        }
        return PipelineRun.restore(snapshot, this.model);
    }

    public save(run: PipelineRun): void {
        this.store.save(run.snapshot());
    }
}
