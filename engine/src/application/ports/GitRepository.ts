// ENG-FR-01 — the engine asks git which branch the run belongs to.
// CI-FR-14 (OP-C2) — and, for a room move, HEAD and what is not committed yet.
export interface GitRepository {
    currentBranch(): string;
    head(): string | null;
    uncommittedPaths(): ReadonlyArray<string>;
}
