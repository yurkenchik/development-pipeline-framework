import type { RunRecord } from '../domain/RunRecord.ts';
import type { TestingMode } from '../domain/TestingMode.ts';

// ENG-FR-16 — what one `pipeline test` captured and where it left the slice.
export interface TestRunResult {
    readonly records: ReadonlyArray<RunRecord>;
    readonly mode: TestingMode | null;
    readonly slice: string | null;
    readonly message: string;
}
