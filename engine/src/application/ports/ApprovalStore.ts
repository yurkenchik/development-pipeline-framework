import type { Approval } from '../../domain/Approval.ts';

// ENG-FR-20 — the human's approvals, one per branch and stage, kept in the attestations folder.
export interface ApprovalStore {
    find(branchSlug: string, stage: string): Approval | null;
    record(branchSlug: string, stage: string, approval: Approval): void;
}
