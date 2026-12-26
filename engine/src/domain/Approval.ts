import type { ApprovedDocument } from './ApprovedDocument.ts';

// ENG-FR-20 (FW-DEC-45) — the human's approval of a room's document (`pipeline approve`), kept in the attestations folder.
export interface Approval {
    readonly constraintId: string;
    readonly documents: ReadonlyArray<ApprovedDocument>;
    // The hard-to-reverse decisions shown when it was approved: their IDs, or their text when they have none.
    readonly decisions: ReadonlyArray<string>;
    readonly note: string | null;
    readonly at: string;
}
