import type { RoomModel } from '../domain/RoomModel.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { RoomBriefSource } from './ports/RoomBriefSource.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { RoomContext } from './RoomContext.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { ShowStatus } from './ShowStatus.ts';

// HK-FR-06 / HK-FR-07 — the room in front of the agent. No work branch or no run → a notice saying what the human does next.
export class ReadRoomContext {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly briefs: RoomBriefSource;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, briefs: RoomBriefSource) {
        this.store = store;
        this.git = git;
        this.model = model;
        this.briefs = briefs;
    }

    public execute(): RoomContext {
        const branch = this.git.currentBranch();
        try {
            this.model.branchTypeOf(branch);
        } catch (error: unknown) {
            if (error instanceof PipelineRefusal) {
                return this.notice(branch, `Pipeline: ${error.message} Nothing in the host is written on '${branch}' — the human switches to a work branch first.`);
            }
            throw error;
        }
        if (this.store.load(branch) === null) {
            return this.notice(branch, `Pipeline: No pipeline run on '${branch}' yet. Only pipeline.profile is writable; once it is filled, run 'pipeline init' to open the run.`);
        }
        const status = new ShowStatus(this.store, this.git, this.model).execute();
        const inRoom = status.opened && !status.completed;
        return { branch, notice: null, status, brief: inRoom ? this.briefs.read(status.room) : null };
    }

    private notice(branch: string, text: string): RoomContext {
        return { branch, notice: text, status: null, brief: null };
    }
}
