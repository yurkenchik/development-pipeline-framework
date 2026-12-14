import type { CoverageScan } from './CoverageScan.ts';
import type { CoverageSet } from './CoverageSet.ts';

// VAL-FR-09 · TS-04 — the coverage set of a scan: requirements with at least one wrapper, and every wrapper ID.
export class CoverageSets {
    public static of(scan: CoverageScan): CoverageSet {
        return {
            requirements: scan.requirements.filter((requirement) => requirement.tests.length > 0).map((requirement) => requirement.id),
            wrappers: [...new Set(scan.requirements.flatMap((requirement) => requirement.tests))].sort(),
        };
    }
}
