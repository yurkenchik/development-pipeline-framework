import type { ConstraintResult } from './ConstraintResult.ts';
import type { Verdict } from './Verdict.ts';

// ENG-FR-14 — one ValidationRun::<Gate> (ENFORCEMENT-LAYERS.md §5).
export interface GateReport {
    readonly gate: string;
    readonly branch: string;
    readonly stage: string;
    readonly at: string;
    readonly results: ReadonlyArray<ConstraintResult>;
    readonly verdict: Exclude<Verdict, 'TradeOffApplied'>;
    readonly failedBlocking: number;
    readonly failedShouldFix: number;
    readonly openItems: ReadonlyArray<string>;
}
