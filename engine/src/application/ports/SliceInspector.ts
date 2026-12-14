import type { CoverageScan } from '../../domain/CoverageScan.ts';
// ENG-FR-10 / ENG-FR-16 / ENG-FR-17 — what the engine compares between captures.
export interface SliceInspector {
    // hash of every test-path file that names the slice ID (its wrappers quote their test IDs)
    testFilesHash(sliceId: string): string;
    // hash of the requirement's block in the requirements doc; null when no such requirement
    requirementHash(sliceId: string): string | null;
    reproImpossible(branchSlug: string): boolean;
    head(): string;
    // VAL-FR-08 — every defined requirement's trace through the test and production paths.
    coverage(): CoverageScan;
}
