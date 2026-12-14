import type { CiCheck } from '../domain/CiCheck.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';

// CI-FR-05..10 — the history checks `pipeline ci` runs on a finished run (CheckHistory).
export interface HistoryChecks {
    execute(run: RunSnapshot, profile: PipelineProfile): ReadonlyArray<CiCheck>;
}
