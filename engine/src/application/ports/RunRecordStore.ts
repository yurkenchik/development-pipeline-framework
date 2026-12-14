import type { CoverageMap } from '../../domain/CoverageMap.ts';
import type { RunRecord } from '../../domain/RunRecord.ts';

// ENG-FR-16 — engine-captured run records (engine-only, never committed — FW-DEC-16).
export interface RunRecordStore {
    save(branchSlug: string, record: RunRecord): void;
    list(branchSlug: string): ReadonlyArray<RunRecord>;
    // VAL-FR-11 · TS-20 — the coverage map, rewritten on every capture.
    saveCoverageMap(branchSlug: string, map: CoverageMap): void;
}
