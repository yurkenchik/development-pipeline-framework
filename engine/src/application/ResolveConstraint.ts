import type { Resolution } from '../domain/Resolution.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { ConstraintGateRunner } from './ConstraintGateRunner.ts';
import type { Clock } from './ports/Clock.ts';
import type { ConstraintCatalogue } from './ports/ConstraintCatalogue.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ResolutionStore } from './ports/ResolutionStore.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { ResolveRequest } from './ResolveRequest.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-13 — the human settles a NeedsConsideration, or trades off a Should-fix failure. Never a Blocking failure (FW-DEC-07),
// never a proven failure "as passed".
export class ResolveConstraint {
    private readonly runs: RunRepository;
    private readonly model: RoomModel;
    private readonly catalogue: ConstraintCatalogue;
    private readonly gates: ConstraintGateRunner;
    private readonly resolutions: ResolutionStore;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, catalogue: ConstraintCatalogue, gates: ConstraintGateRunner,
        resolutions: ResolutionStore, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.model = model;
        this.catalogue = catalogue;
        this.gates = gates;
        this.resolutions = resolutions;
        this.clock = clock;
    }

    public execute(request: ResolveRequest): Resolution {
        const run = this.runs.current().snapshot();
        const constraint = this.catalogue.byId(request.constraintId);
        if (constraint === null) {
            throw new PipelineRefusal('unknown-constraint', `No constraint ${request.constraintId}.`);
        }
        if (request.reason.trim().length === 0) {
            throw new PipelineRefusal('resolve-needs-reason', 'A resolution always carries a reason.');
        }
        const raw = this.gates.rawVerdictOf(run, constraint);
        if (raw.verdict === 'GatePassed') {
            throw new PipelineRefusal('resolve-nothing-open', `${constraint.id} already passes; there is nothing to resolve.`);
        }
        if (raw.verdict === 'GateFailed' && request.as === 'passed') {
            throw new PipelineRefusal('resolve-proven-failure', `${constraint.id} failed a deterministic check (${raw.detail}); fix it — a proven failure can't be resolved as passed.`);
        }
        if (raw.verdict === 'GateFailed' && constraint.severity === 'Blocking') {
            throw new PipelineRefusal('tradeoff-on-blocking', `${constraint.id} is a Blocking failure; it is fixed, never traded off (FW-DEC-07).`);
        }
        const resolution: Resolution = { constraintId: constraint.id, as: request.as, reason: request.reason.trim(), at: this.clock.now() };
        this.resolutions.record(run.branch.replaceAll('/', '--'), this.model.stageOfMilestone(constraint.milestone), resolution);
        return resolution;
    }
}
