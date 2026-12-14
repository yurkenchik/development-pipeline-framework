import type { Verdict } from './Verdict.ts';

// ENG-FR-12 — what one check kind of one constraint concluded.
export interface KindResult {
    readonly verdict: Exclude<Verdict, 'TradeOffApplied'>;
    readonly detail: string;
}
