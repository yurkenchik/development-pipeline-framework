import type { GitRepository } from '../../src/application/ports/GitRepository.ts';

// Test double for the GitRepository port — the branch, HEAD and uncommitted paths are whatever the test sets.
export class FixedGitRepository implements GitRepository {
    private branch: string;
    private sha: string | null = 'c0ffee0000000000000000000000000000000000';
    private dirty: ReadonlyArray<string> = [];

    public constructor(branch: string) {
        this.branch = branch;
    }

    public currentBranch(): string {
        return this.branch;
    }

    public head(): string | null {
        return this.sha;
    }

    public uncommittedPaths(): ReadonlyArray<string> {
        return this.dirty;
    }

    public checkout(branch: string): void {
        this.branch = branch;
    }

    public commit(sha: string): void {
        this.sha = sha;
        this.dirty = [];
    }

    public edit(...paths: Array<string>): void {
        this.dirty = [...this.dirty, ...paths];
    }
}
