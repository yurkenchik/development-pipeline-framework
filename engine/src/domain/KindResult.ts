import type { Verdict } from './Verdict.ts';

// ENG-FR-12 — what one check kind of one constraint concluded.
export interface KindResult {
    readonly verdict: Exclude<Verdict, 'TradeOffApplied'>;
    readonly detail: string;
    // ENG-FR-12 — a mechanical signal raised *for* the constraint's judgment part (e.g. DM-04's list of unmarked sections):
    // a pass judgment recorded since the room opened settles it.
    readonly forJudgment?: boolean;
}
