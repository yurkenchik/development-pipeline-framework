// ENG-FR-20 — one approved document: the approval holds while the document's git blob hash equals this one.
export interface ApprovedDocument {
    readonly path: string;
    readonly blob: string;
}
