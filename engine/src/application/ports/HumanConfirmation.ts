import type { ApprovalReview } from '../ApprovalReview.ts';

// ENG-FR-20 — asks the person at the terminal.
export interface HumanConfirmation {
    // Is there a real terminal to ask on?
    available(): boolean;
    confirm(review: ApprovalReview): boolean;
}
