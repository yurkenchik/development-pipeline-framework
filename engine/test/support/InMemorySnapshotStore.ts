import type { SnapshotStore } from '../../src/application/ports/SnapshotStore.ts';
import type { TreeSnapshot } from '../../src/application/ports/TreeSnapshot.ts';

// Test double for the SnapshotStore port.
export class InMemorySnapshotStore implements SnapshotStore {
    public readonly saved: Map<string, TreeSnapshot> = new Map();

    public save(id: string, snapshot: TreeSnapshot): void {
        this.saved.set(id, snapshot);
    }

    public take(id: string): TreeSnapshot | null {
        const found = this.saved.get(id) ?? null;
        this.saved.delete(id);
        return found;
    }
}
