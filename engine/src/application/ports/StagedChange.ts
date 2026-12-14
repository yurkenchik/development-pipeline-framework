// CI-FR-11 — what is about to be committed: the staged paths, and a staged file before (HEAD) and after (the index).
export interface StagedChange {
    paths(): ReadonlyArray<string>;
    merging(): boolean;
    headFile(path: string): string | null;
    stagedFile(path: string): string | null;
}
