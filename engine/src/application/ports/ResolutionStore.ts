import type { Resolution } from '../../domain/Resolution.ts';

// ENG-FR-13 — the human's resolutions, kept in the attestations folder.
export interface ResolutionStore {
    find(branchSlug: string, stage: string, constraintId: string): Resolution | null;
    record(branchSlug: string, stage: string, resolution: Resolution): void;
}
