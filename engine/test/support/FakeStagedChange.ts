import type { StagedChange } from '../../src/application/ports/StagedChange.ts';

// Test double for the StagedChange port — what is staged, and the file before (HEAD) and after (index).
export class FakeStagedChange implements StagedChange {
    public staged: ReadonlyArray<string> = [];
    public inMerge = false;
    public readonly head: Map<string, string> = new Map();
    public readonly index: Map<string, string> = new Map();

    public paths(): ReadonlyArray<string> {
        return this.staged;
    }

    public merging(): boolean {
        return this.inMerge;
    }

    public headFile(path: string): string | null {
        return this.head.get(path) ?? null;
    }

    public stagedFile(path: string): string | null {
        return this.index.get(path) ?? null;
    }
}
