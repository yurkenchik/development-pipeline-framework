import type { RoomModel } from '../domain/RoomModel.ts';
import type { WriteDecision } from '../domain/WriteDecision.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StateStore } from './ports/StateStore.ts';
import { WritePolicy } from '../domain/WritePolicy.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-09 — `pipeline can-write <path>`: what the G2 PreToolUse hook asks before every write.
export class CheckWrite {
    private readonly runs: RunRepository;
    private readonly model: RoomModel;
    private readonly profile: ProfileSource;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, profile: ProfileSource) {
        this.runs = new RunRepository(store, git, model);
        this.model = model;
        this.profile = profile;
    }

    // `hostRelativePath` is relative to the host root, forward slashes.
    public execute(hostRelativePath: string): WriteDecision {
        const state = this.runs.current().snapshot();
        const policy = new WritePolicy(this.model, this.profile.load());
        return policy.decide({
            branchSlug: state.branch.replaceAll('/', '--'),
            branchType: state.branchType,
            ladder: state.ladder,
            room: state.room,
            mode: state.mode,
            completed: state.completed,
            opened: state.opened,
        }, hostRelativePath);
    }
}
