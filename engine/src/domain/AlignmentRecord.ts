import type { CoverageSet } from './CoverageSet.ts';

// VAL-FR-09 · TS-04 / TS-22 — one alignment pass: the green run it started from, the coverage set before and after, and the
// green full run it ended on (null while it is still open).
export interface AlignmentRecord {
    readonly startedAt: string;
    readonly fromRunId: string | null;
    readonly before: CoverageSet;
    readonly endedAt: string | null;
    readonly endRunId: string | null;
    readonly after: CoverageSet | null;
}
