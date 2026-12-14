import type { RunList } from '../../src/application/ports/RunList.ts';
import type { StateStore } from '../../src/application/ports/StateStore.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';

// Test double for the StateStore port — keeps deep copies so tests can't mutate stored state by accident.
export class InMemoryStateStore implements StateStore, RunList {
    private readonly snapshots: Map<string, string> = new Map();

    public load(branch: string): RunSnapshot | null {
        const raw = this.snapshots.get(branch);
        if (raw === undefined) {
            return null;
        }
        return JSON.parse(raw) as RunSnapshot;
    }

    public all(): ReadonlyArray<RunSnapshot> {
        return [...this.snapshots.values()].map((raw) => JSON.parse(raw) as RunSnapshot);
    }

    public save(snapshot: RunSnapshot): void {
        this.snapshots.set(snapshot.branch, JSON.stringify(snapshot));
    }
}
