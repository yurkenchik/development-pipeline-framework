import type { Judgment } from '../domain/Judgment.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { ConstraintCatalogue } from './ports/ConstraintCatalogue.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { JudgmentStore } from './ports/JudgmentStore.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { JudgeRequest } from './JudgeRequest.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-12 — records the agent's judgment on a constraint's judgment part (FW-DEC-34). A concern is advice, never a failure.
export class JudgeConstraint {
    private readonly runs: RunRepository;
    private readonly model: RoomModel;
    private readonly catalogue: ConstraintCatalogue;
    private readonly judgments: JudgmentStore;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, catalogue: ConstraintCatalogue, judgments: JudgmentStore, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.model = model;
        this.catalogue = catalogue;
        this.judgments = judgments;
        this.clock = clock;
    }

    public execute(request: JudgeRequest): Judgment {
        const branch = this.runs.current().snapshot().branch;
        const constraint = this.catalogue.byId(request.constraintId);
        if (constraint === null) {
            throw new PipelineRefusal('unknown-constraint', `No constraint ${request.constraintId}.`);
        }
        if (!constraint.kinds.includes('judgment')) {
            throw new PipelineRefusal('not-a-judgment', `${constraint.id} has no judgment part (${constraint.kinds.join(' + ')}); its verdict comes from a validator.`);
        }
        const concern = request.concern === null ? null : request.concern.trim();
        const judgment: Judgment = {
            constraintId: constraint.id,
            verdict: concern === null || concern.length === 0 ? 'pass' : 'concern',
            concern: concern === null || concern.length === 0 ? null : concern,
            at: this.clock.now(),
        };
        this.judgments.record(branch.replaceAll('/', '--'), this.model.stageOfMilestone(constraint.milestone), judgment);
        return judgment;
    }
}
