import type { BranchCommit } from '../../domain/BranchCommit.ts';

// CI-FR-05..10 — the branch's commits since its base, read from git.
export interface BranchHistory {
    mergeBase(baseBranch: string): string;
    // Oldest first, along the first parent; a merge lists only what the merge itself changed.
    commits(base: string): ReadonlyArray<BranchCommit>;
    isAncestor(sha: string, of: string): boolean;
    fileAt(sha: string, path: string): string | null;
    changedSince(base: string): ReadonlyArray<string>;
}
