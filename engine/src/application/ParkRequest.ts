// ENG-FR-07 — `pipeline park "<item>" --for <room|roadmap> [--by human|agent]`.
export interface ParkRequest {
    readonly item: string;
    readonly belongsTo: string;
    readonly raisedBy: string;
}
