import type { Approval } from '../domain/Approval.ts';

// ENG-FR-20 — what `pipeline approve` did. unchanged: the earlier approval still holds, so nothing was recorded.
export interface ApprovalResult {
    readonly outcome: 'approved' | 'unchanged' | 'declined';
    readonly approval: Approval | null;
}
