import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RuleRegistry } from './RuleRegistry.ts';

// ENG-FR-15 · RS-02 — every Blocking rule the profile disables (alone, or with its area) has the owner's sign-off:
// .pipeline/attestations/<branch>/run-start/sign-off-<RULE-ID or PREFIX>.md
export class DisabledBlockingSignOffEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RS-02';
    public readonly kind: CheckKind = 'attestation';
    private readonly registry: RuleRegistry;

    public constructor(registry: RuleRegistry) {
        this.registry = registry;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const profile = context.profile;
        if (profile === null) {
            return { verdict: 'GateFailed', detail: 'no readable pipeline.profile' };
        }
        const needed = [
            ...profile.overrides.filter((row) => row.override === 'off' && this.registry.find(row.rule)?.severity === 'Blocking').map((row) => row.rule),
            ...profile.ruleSets.filter((set) => !set.active && this.registry.hasBlockingIn(set.prefix)).map((set) => set.prefix),
        ];
        const directory = join(context.hostRoot, '.pipeline', 'attestations', context.branchSlug, 'run-start');
        const missing = needed.filter((name) => !existsSync(join(directory, `sign-off-${name}.md`))).map((name) => `sign-off-${name}.md`);
        return missing.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: `missing owner sign-off: ${missing.join(', ')}` };
    }
}
