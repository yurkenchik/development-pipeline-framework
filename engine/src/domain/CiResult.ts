import type { CiCheck } from './CiCheck.ts';

// CI-FR-01 — ValidationRun::CI: the whole CI verdict for one branch. Only GatePassed or GateFailed — CI never leaves an item open.
export interface CiResult {
    readonly branch: string;
    readonly verdict: 'GatePassed' | 'GateFailed';
    readonly skipped: boolean;
    readonly checks: ReadonlyArray<CiCheck>;
}
