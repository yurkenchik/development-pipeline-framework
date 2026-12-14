import type { CoverageSet } from './CoverageSet.ts';

// ENG-FR-16 — what one `pipeline test` observed, handed to the run aggregate to decide the next mode.
export interface TestCapture {
    readonly sliceRunId: string | null;
    readonly slicePassed: boolean | null;
    readonly fullRunId: string | null;
    readonly fullPassed: boolean | null;
    readonly sliceTestHash: string | null;
    readonly requirementHash: string | null;
    readonly reproImpossible: boolean;
    // VAL-FR-09 — the coverage set after this capture (what an ending alignment pass is compared on).
    readonly coverage: CoverageSet;
}
