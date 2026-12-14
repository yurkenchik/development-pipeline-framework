import type { BranchHistory } from '../../src/application/ports/BranchHistory.ts';
import type { BranchCommit } from '../../src/domain/BranchCommit.ts';

// Test double for the BranchHistory port — the branch's commits and file contents are whatever the test lays down.
export class FakeBranchHistory implements BranchHistory {
    public readonly base: string;
    private readonly list: Array<BranchCommit> = [];
    private readonly files: Map<string, string> = new Map();
    private readonly ancestors: Set<string> = new Set();

    public constructor(base: string) {
        this.base = base;
    }

    public add(commit: BranchCommit, files: Record<string, string> = {}): void {
        this.list.push({ parent: this.list.at(-1)?.sha ?? this.base, message: 'x\n\nDocs-Impact: none — test', ...commit });
        for (const [path, content] of Object.entries(files)) {
            this.files.set(`${commit.sha}:${path}`, content);
        }
    }

    public ancestorOfBase(sha: string): void {
        this.ancestors.add(sha);
    }

    public mergeBase(): string {
        return this.base;
    }

    public commits(): ReadonlyArray<BranchCommit> {
        return this.list;
    }

    public isAncestor(sha: string, of: string): boolean {
        return of === this.base && (sha === this.base || this.ancestors.has(sha));
    }

    // As git: the file as of that commit — its content at the last commit up to `sha` that wrote it.
    public fileAt(sha: string, path: string): string | null {
        const upTo = this.list.findIndex((commit) => commit.sha === sha);
        for (let index = upTo; index >= 0; index -= 1) {
            const found = this.files.get(`${this.list[index]?.sha ?? ''}:${path}`);
            if (found !== undefined) {
                return found;
            }
        }
        return null;
    }

    public changedSince(): ReadonlyArray<string> {
        return [...new Set(this.list.flatMap((commit) => commit.paths))].sort();
    }
}
