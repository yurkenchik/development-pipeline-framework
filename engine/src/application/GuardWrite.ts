import { posix } from 'node:path';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { WriteCategory } from '../domain/WriteCategory.ts';
import type { WriteDecision } from '../domain/WriteDecision.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { CheckWrite } from './CheckWrite.ts';

const PROFILE_PATH = 'pipeline.profile';

// HK-FR-02 — the write guard the PreToolUse hook asks. It is `can-write`, plus the answer for a host with no open run:
// outside the host → not ours; main / development / unknown prefix → nothing (OP-H1); work branch, no run → the profile only.
export class GuardWrite {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly check: CheckWrite;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, profile: ProfileSource) {
        this.store = store;
        this.git = git;
        this.model = model;
        this.check = new CheckWrite(store, git, model, profile);
    }

    // `hostRelativePath` is relative to the host root, forward slashes.
    public execute(hostRelativePath: string): WriteDecision {
        const path = posix.normalize(hostRelativePath.replaceAll('\\', '/'));
        if (path === '..' || path.startsWith('../') || posix.isAbsolute(path)) {
            return this.decision(path, true, 'outside-host', 'outside the host repository — not the pipeline’s to refuse');
        }
        const branch = this.git.currentBranch();
        try {
            this.model.branchTypeOf(branch);
        } catch (error: unknown) {
            if (error instanceof PipelineRefusal) {
                return this.decision(path, false, 'no-work-branch', `${error.message} Nothing in the host is written on '${branch}' — switch to a work branch.`);
            }
            throw error;
        }
        if (this.store.load(branch) === null) {
            if (path === PROFILE_PATH) {
                return this.decision(path, true, 'always-writable', 'pipeline.profile is writable before the run exists — filling it is how the run starts');
            }
            return this.decision(path, false, 'no-run', `No pipeline run on '${branch}' yet. Ask the human to run 'pipeline init' first.`);
        }
        return this.check.execute(path);
    }

    private decision(path: string, allowed: boolean, category: WriteCategory, reason: string): WriteDecision {
        return { path, allowed, category, reason };
    }
}
