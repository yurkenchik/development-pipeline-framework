// CI-FR-07 — runs a command against one commit's tree, outside the host's working tree.
export interface CommitSuite {
    run(sha: string, command: string): { readonly passed: boolean; readonly tail: string };
}
