import type { RunSnapshot } from '../../domain/RunSnapshot.ts';

// SKL-FR-01 — every run whose state is in the tree (the current branch's, and those merged in with their features).
export interface RunList {
    all(): ReadonlyArray<RunSnapshot>;
}
