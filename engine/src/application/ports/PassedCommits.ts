// CI-FR-07 (OP-C3) — commits already green with the same command, from an earlier CI run of the same pull request.
export interface PassedCommits {
    has(sha: string, command: string): boolean;
    add(sha: string, command: string): void;
}
