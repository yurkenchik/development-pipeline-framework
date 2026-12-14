// CI-FR-05 — one commit of the branch, oldest first along the first parent. For a merge, `paths` holds only what the
// merge itself changed (conflict resolutions), not what came in from the other side.
export interface BranchCommit {
    readonly sha: string;
    readonly paths: ReadonlyArray<string>;
    readonly parent?: string;
    readonly message?: string;
    readonly merge?: boolean;
}
