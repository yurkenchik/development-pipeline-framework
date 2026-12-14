import type { RoomModel } from '../domain/RoomModel.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// CI-FR-11 — which branches a git hook speaks for: a work branch ('work'); main / development and a detached HEAD
// (a rebase or bisect in progress) are not its to check ('skip'); an unknown prefix is refused with the model's reason.
export class HookBranch {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    public classify(branch: string): 'work' | 'skip' | string {
        if (branch === 'HEAD') {
            return 'skip';
        }
        try {
            this.model.branchTypeOf(branch);
            return 'work';
        } catch (error: unknown) {
            if (error instanceof PipelineRefusal && error.code === 'protected-branch') {
                return 'skip';
            }
            if (error instanceof PipelineRefusal && error.code === 'unknown-branch-type') {
                return error.message;
            }
            throw error;
        }
    }
}
