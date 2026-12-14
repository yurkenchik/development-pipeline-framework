import type { CoverageScan } from './CoverageScan.ts';

// VAL-FR-11 · TS-20 — the coverage map the engine writes on every capture
// (.pipeline/evidence/<branch>/testing/coverage-map.json, engine only): the scan, when, after which run, and what is uncovered.
export interface CoverageMap extends CoverageScan {
    readonly computedAt: string;
    readonly lastRunId: string | null;
    readonly uncovered: ReadonlyArray<string>;
}
