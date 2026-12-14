// ENG-FR-12 — `pipeline judge <ID> --pass` (concern null) or `--concern "<text>"`.
export interface JudgeRequest {
    readonly constraintId: string;
    readonly concern: string | null;
}
