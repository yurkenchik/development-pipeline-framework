// CI-FR-10 — the human's resolutions and trade-offs on the branch, one line each, for the reviewer (OP-C1).
export interface HumanRecords {
    resolutions(branchSlug: string): ReadonlyArray<string>;
}
