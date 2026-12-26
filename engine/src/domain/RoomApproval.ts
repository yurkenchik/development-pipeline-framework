// ENG-FR-20 — what the human approves in a room (rooms.json): the constraint it answers and the document's file name.
export interface RoomApproval {
    readonly constraint: string;
    readonly document: string;
}
