import type { ConstraintResult } from './ConstraintResult.ts';
import type { Constraint } from './Constraint.ts';
import type { GateReport } from './GateReport.ts';
import type { KindResult } from './KindResult.ts';
import type { Resolution } from './Resolution.ts';

const RANK: Readonly<Record<KindResult['verdict'], number>> = { GatePassed: 0, NeedsConsideration: 1, GateFailed: 2 };

// ENG-FR-12 / ENG-FR-13 — the verdict rules of ENFORCEMENT-LAYERS.md §5, in one place.
export class VerdictRules {
    // ENG-FR-12 — several kinds: the worst wins.
    public combine(results: ReadonlyArray<KindResult>): KindResult {
        const worst = Math.max(...results.map((result) => RANK[result.verdict]));
        const verdict = (Object.keys(RANK) as Array<KindResult['verdict']>).find((key) => RANK[key] === worst) ?? 'GatePassed';
        const detail = results.filter((result) => result.verdict === verdict).map((result) => result.detail).filter((text) => text.length > 0).join('; ');
        return { verdict, detail };
    }

    // ENG-FR-13 — NeedsConsideration is resolved by the human; a Should-fix GateFailed may be traded off; a Blocking one never.
    public applyResolution(constraint: Constraint, raw: KindResult, resolution: Resolution | null): ConstraintResult {
        const base = { id: constraint.id, title: constraint.title, severity: constraint.severity, kinds: constraint.kinds, layer: constraint.layer };
        if (resolution !== null && raw.verdict === 'NeedsConsideration') {
            return resolution.as === 'passed'
                ? { ...base, verdict: 'GatePassed', detail: `resolved by the human: ${resolution.reason}` }
                : { ...base, verdict: 'TradeOffApplied', detail: `trade-off: ${resolution.reason}` };
        }
        if (resolution !== null && raw.verdict === 'GateFailed' && resolution.as === 'tradeoff' && constraint.severity !== 'Blocking') {
            return { ...base, verdict: 'TradeOffApplied', detail: `trade-off: ${resolution.reason}` };
        }
        return { ...base, verdict: raw.verdict, detail: raw.detail };
    }

    // ENG-FR-13 — passed when no Blocking / Should-fix GateFailed and no open NeedsConsideration. Hardening never gates.
    public aggregate(gate: string, branch: string, stage: string, at: string, results: ReadonlyArray<ConstraintResult>): GateReport {
        const gating = results.filter((result) => result.severity !== 'Hardening' && result.verdict !== 'n/a');
        const failedBlocking = gating.filter((result) => result.severity === 'Blocking' && result.verdict === 'GateFailed').length;
        const failedShouldFix = gating.filter((result) => result.severity === 'Should-fix' && result.verdict === 'GateFailed').length;
        const openItems = gating.filter((result) => result.verdict === 'NeedsConsideration').map((result) => result.id);
        const verdict = failedBlocking + failedShouldFix > 0 ? 'GateFailed' : openItems.length > 0 ? 'NeedsConsideration' : 'GatePassed';
        return { gate, branch, stage, at, results, verdict, failedBlocking, failedShouldFix, openItems };
    }
}
