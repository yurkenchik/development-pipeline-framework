import type { OneWayDecision } from '../domain/OneWayDecision.ts';

// ENG-FR-20 — one document as the human sees it before answering.
export interface DocumentReview {
    readonly path: string;
    // new: never approved · changed: approved in another version · unchanged: as approved.
    readonly state: 'new' | 'changed' | 'unchanged';
    // The diff since the approved version; null when there is none, or git no longer has that version.
    readonly diff: string | null;
    readonly decisions: ReadonlyArray<OneWayDecision>;
}

// ENG-FR-20 — everything put in front of the human by `pipeline approve`.
export interface ApprovalReview {
    readonly room: string;
    readonly documents: ReadonlyArray<DocumentReview>;
}
