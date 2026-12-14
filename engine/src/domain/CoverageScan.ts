import type { CoveredRequirement } from './CoveredRequirement.ts';

// VAL-FR-08 — every defined requirement's trace, and the IDs annotated in code or tests that no requirements doc defines.
export interface CoverageScan {
    readonly requirements: ReadonlyArray<CoveredRequirement>;
    readonly orphans: ReadonlyArray<string>;
}
