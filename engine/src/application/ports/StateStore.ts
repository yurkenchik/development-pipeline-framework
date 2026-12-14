import type { RunSnapshot } from '../../domain/RunSnapshot.ts';

// ENG-FR-02 — persistence of one run per branch; the engine is its only writer.
export interface StateStore {
    load(branch: string): RunSnapshot | null;
    save(snapshot: RunSnapshot): void;
}
