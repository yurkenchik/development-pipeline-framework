// CI-FR-12 (OP-C5) — the framework CI fetches: a repository and a pinned ref (a release tag or a commit SHA).
export interface FrameworkRef {
    readonly repository: string;
    readonly ref: string;
}
