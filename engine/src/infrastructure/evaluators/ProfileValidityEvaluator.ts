import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RuleRegistry } from './RuleRegistry.ts';
import { HOST_TOOL_CONSTRAINTS } from '../../domain/HostToolConstraints.ts';

// ENG-FR-15 · RS-01 — overrides name registry rules that are isolatable; Milestone 6 (the gate) is never off; every active
// host-tool constraint has its check command in §7 (OP-V1), so none is skipped silently.
export class ProfileValidityEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RS-01';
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
        for (const row of profile.overrides) {
            const rule = this.registry.find(row.rule);
            if (rule === null) {
                problems.push(`${row.rule} is not in the registry`);
            } else if (row.override === 'off' && !rule.isolatable) {
                problems.push(`${row.rule} is not isolatable — disable its whole area instead`);
            }
        }
        if (profile.milestones.some((row) => row.milestone === 6 && !row.active)) {
            problems.push('Milestone 6 is the gate and can never be off');
        }
        const off = new Set(profile.milestones.filter((row) => !row.active).map((row) => row.milestone));
        const declared = new Set(profile.checkCommands.flatMap((row) => row.constraints));
        const missing = HOST_TOOL_CONSTRAINTS.filter((entry) => !off.has(entry.milestone) && !declared.has(entry.id)).map((entry) => entry.id);
        if (missing.length > 0) {
            problems.push(`no check command in pipeline.profile §7 for ${missing.join(', ')}`);
        }
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: problems.join('; ') };
    }
}
