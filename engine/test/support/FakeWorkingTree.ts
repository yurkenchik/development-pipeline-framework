import type { WorkingTree } from '../../src/application/ports/WorkingTree.ts';
import type { TreeSnapshot } from '../../src/application/ports/TreeSnapshot.ts';

// Test double for the WorkingTree port — the test sets what the tree looks like before and after a command.
export class FakeWorkingTree implements WorkingTree {
    public files: Record<string, string> = {};
    // Paths whose working-tree content equals HEAD's.
    public atHead: Set<string> = new Set();

    public snapshot(): TreeSnapshot {
        return { ...this.files };
    }

    public matchesHead(path: string): boolean {
        return this.atHead.has(path);
    }
}
