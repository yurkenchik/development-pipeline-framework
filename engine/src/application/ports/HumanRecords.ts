// CI-FR-10 — the human's resolutions, trade-offs and approvals on the branch, one line each, for the reviewer (OP-C1).
export interface HumanRecords {
    resolutions(branchSlug: string): ReadonlyArray<string>;
    approvals(branchSlug: string): ReadonlyArray<string>;
}
