import type { Verdict } from './Verdict.ts';

// CI-FR-01 — one line of the ValidationRun::CI report.
export interface CiCheck {
    readonly name: string;
    readonly verdict: Verdict;
    readonly summary: string;
    readonly report?: string;
}
