import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RuleRegistry } from './RuleRegistry.ts';

const MILESTONES: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6];

// ENG-FR-15 · RS-03 (mechanical part) — every milestone and every rule area has an on/off toggle; every off has a reason.
export class ToggleCompletenessEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RS-03';
    public readonly kind: CheckKind = 'mechanical';
    private readonly registry: RuleRegistry;

    public constructor(registry: RuleRegistry) {
        this.registry = registry;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const profile = context.profile;
        if (profile === null) {
            return { verdict: 'GateFailed', detail: 'no readable pipeline.profile' };
        }
        const problems: Array<string> = [];
        for (const milestone of MILESTONES) {
            const row = profile.milestones.find((entry) => entry.milestone === milestone);
            if (row === undefined) {
                problems.push(`Milestone ${milestone} has no toggle`);
            } else if (!row.active && row.reason.length === 0) {
                problems.push(`Milestone ${milestone} is off without a reason`);
            }
        }
        for (const prefix of this.registry.prefixes()) {
            const row = profile.ruleSets.find((entry) => entry.prefix === prefix);
            if (row === undefined) {
                problems.push(`rule area ${prefix}- has no toggle`);
            } else if (!row.active && row.reason.length === 0) {
                problems.push(`rule area ${prefix}- is off without a reason`);
            }
        }
        for (const row of profile.overrides.filter((entry) => entry.reason.length === 0)) {
            problems.push(`override of ${row.rule} has no reason`);
        }
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: problems.join('; ') };
    }
}
