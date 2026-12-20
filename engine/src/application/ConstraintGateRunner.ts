import type { CheckKind } from '../domain/CheckKind.ts';
import type { Constraint } from '../domain/Constraint.ts';
import type { ConstraintResult } from '../domain/ConstraintResult.ts';
import type { EvaluationContext } from '../domain/EvaluationContext.ts';
import type { GateOutcome } from '../domain/GateOutcome.ts';
import type { Judgment } from '../domain/Judgment.ts';
import type { KindResult } from '../domain/KindResult.ts';
import type { RoomId } from '../domain/RoomId.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { EvaluationContextFactory } from './EvaluationContextFactory.ts';
import type { EvaluatorRegistry } from './EvaluatorRegistry.ts';
import type { Clock } from './ports/Clock.ts';
import type { ConstraintCatalogue } from './ports/ConstraintCatalogue.ts';
import type { GateRunner } from './ports/GateRunner.ts';
import type { JudgmentStore } from './ports/JudgmentStore.ts';
import type { ReportWriter } from './ports/ReportWriter.ts';
import type { ResolutionStore } from './ports/ResolutionStore.ts';
import { VerdictRules } from '../domain/VerdictRules.ts';

const FULL_RUN_ONLY = '(full run only)';

// ENG-FR-12..14 — a gate is its milestone's CONSTRAINTS.md, run as ValidationRun::<Gate>.
// Final check re-runs every gate of the ladder plus the full documentation pass (Milestone 6).
export class ConstraintGateRunner implements GateRunner {
    private readonly model: RoomModel;
    private readonly catalogue: ConstraintCatalogue;
    private readonly registry: EvaluatorRegistry;
    private readonly judgments: JudgmentStore;
    private readonly resolutions: ResolutionStore;
    private readonly reports: ReportWriter;
    private readonly clock: Clock;
    private readonly contextOf: EvaluationContextFactory;
    private readonly rules = new VerdictRules();

    public constructor(model: RoomModel, catalogue: ConstraintCatalogue, registry: EvaluatorRegistry, judgments: JudgmentStore,
        resolutions: ResolutionStore, reports: ReportWriter, clock: Clock, contextOf: EvaluationContextFactory) {
        this.model = model;
        this.catalogue = catalogue;
        this.registry = registry;
        this.judgments = judgments;
        this.resolutions = resolutions;
        this.reports = reports;
        this.clock = clock;
        this.contextOf = contextOf;
    }

    // ENG-FR-15 — ValidationRun::RunStart (Milestone 7's constraints, milestone 0 in the manifest).
    public runRunStart(run: RunSnapshot): GateOutcome {
        const pass = this.model.passGate('runStart');
        return this.run(run, run.room, pass.gate, pass.title, [pass.milestone], true);
    }

    public runGate(run: RunSnapshot, room: RoomId): GateOutcome {
        const isFinal = this.model.isPass(room);
        const milestones = isFinal
            ? [...run.ladder.filter((step) => !this.model.isPass(step)).map((step) => this.model.milestoneOf(step)), this.model.passGate('documentation').milestone]
            : [this.model.milestoneOf(room)];
        return this.run(run, room, this.model.gateName(room), this.model.title(room), milestones, isFinal);
    }

    public runDocumentationPass(run: RunSnapshot, room: RoomId, full: boolean): GateOutcome {
        const pass = this.model.passGate('documentation');
        return this.run(run, room, pass.gate, `${pass.title} after ${this.model.title(room)}${full ? ' (full)' : ''}`, [pass.milestone], full);
    }

    // ENG-FR-13 — the verdict before any human resolution; `pipeline resolve` validates against it.
    public rawVerdictOf(run: RunSnapshot, constraint: Constraint): KindResult {
        return this.evaluate(constraint, this.contextOf(run, true));
    }

    private run(run: RunSnapshot, room: RoomId, gate: string, stage: string, milestones: ReadonlyArray<number>, full: boolean): GateOutcome {
        const context = this.contextOf(run, full);
        const empty = milestones.filter((milestone) => !this.milestoneOff(context, milestone) && this.catalogue.forMilestone(milestone).length === 0);
        if (empty.length > 0) {
            // A gate with nothing to check must never pass (a mis-numbered milestone once made RunStart pass empty).
            return { gate, room, verdict: 'GateFailed', summary: `ValidationRun::${gate}: no constraints found for milestone ${empty.join(', ')} — the manifest or rooms.json is wrong`, openItems: [] };
        }
        const results = milestones.flatMap((milestone) => this.catalogue.forMilestone(milestone).map((constraint) => this.result(constraint, context, this.milestoneOff(context, milestone))));
        const report = this.rules.aggregate(gate, run.branch, stage, this.clock.now(), results);
        const path = this.reports.write(context.branchSlug, report);
        const summary = report.verdict === 'GatePassed'
            ? `ValidationRun::${gate} passed`
            : `ValidationRun::${gate}: ${report.failedBlocking} Blocking failed, ${report.failedShouldFix} Should-fix failed, ${report.openItems.length} NeedsConsideration open`;
        return { gate, room, verdict: report.verdict, summary, openItems: report.openItems, report: path };
    }

    private result(constraint: Constraint, context: EvaluationContext, milestoneOff: boolean): ConstraintResult {
        const notApplicable = (detail: string): ConstraintResult => ({ id: constraint.id, title: constraint.title, severity: constraint.severity, kinds: constraint.kinds, layer: constraint.layer, verdict: 'n/a', detail });
        if (milestoneOff) {
            return notApplicable('milestone disabled in pipeline.profile');
        }
        if (!context.full && constraint.title.includes(FULL_RUN_ONLY)) {
            return notApplicable('full run only');
        }
        const disabled = this.disabledRules(context);
        if (constraint.rules.length > 0 && constraint.rules.every((rule) => disabled(rule))) {
            return notApplicable('disabled in pipeline.profile');
        }
        const stage = this.model.stageOfMilestone(constraint.milestone);
        const resolution = this.resolutions.find(context.branchSlug, stage, constraint.id);
        return this.rules.applyResolution(constraint, this.evaluate(constraint, context), resolution);
    }

    // ENG-FR-13 — a rule is disabled by its rule-set being off or by an "off" override (orchestrator-protocol §5).
    private disabledRules(context: EvaluationContext): (rule: string) => boolean {
        const profile = context.profile;
        if (profile === null) {
            return () => false;
        }
        const offSets = new Set(profile.ruleSets.filter((set) => !set.active).map((set) => set.prefix));
        const offRules = new Set(profile.overrides.filter((row) => row.override === 'off').map((row) => row.rule));
        return (rule: string) => offSets.has(rule.slice(0, 3)) || offRules.has(rule);
    }

    private milestoneOff(context: EvaluationContext, milestone: number): boolean {
        return context.profile?.milestones.some((row) => row.milestone === milestone && !row.active) ?? false;
    }

    private evaluate(constraint: Constraint, context: EvaluationContext): KindResult {
        const judgment = this.judgments.find(context.branchSlug, this.model.stageOfMilestone(constraint.milestone), constraint.id);
        // A signal raised for judgment is settled by a pass judgment made since the room opened — not by one from an earlier
        // room, whose documentation pass looked at other content.
        const settles = judgment !== null && judgment.verdict === 'pass' && judgment.at >= context.run.roomEnteredAt;
        return this.rules.combine(constraint.kinds.map((kind) => this.evaluateKind(constraint, kind, context, judgment))
            .map((result) => (result.forJudgment === true && result.verdict === 'NeedsConsideration' && settles
                ? { verdict: 'GatePassed', detail: '' }
                : result)));
    }

    private evaluateKind(constraint: Constraint, kind: CheckKind, context: EvaluationContext, judgment: Judgment | null): KindResult {
        if (kind === 'judgment') {
            if (judgment === null) {
                return { verdict: 'NeedsConsideration', detail: 'not judged (pipeline judge)' };
            }
            return judgment.verdict === 'pass' ? { verdict: 'GatePassed', detail: '' } : { verdict: 'NeedsConsideration', detail: judgment.concern ?? '' };
        }
        const evaluator = this.registry.find(constraint.id, kind);
        if (evaluator === null) {
            return { verdict: 'NeedsConsideration', detail: `${kind} validator not built (G6)` };
        }
        return evaluator.evaluate(context);
    }
}
