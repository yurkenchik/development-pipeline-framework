// ENG-FR-05 — `pipeline escape --to <room> --reason "<text>" [--trigger <constraint-id>]`.
export interface EscapeRequest {
    readonly to: string;
    readonly reason: string;
    readonly trigger: string | null;
}
