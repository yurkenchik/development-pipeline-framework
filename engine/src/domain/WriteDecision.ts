import type { WriteCategory } from './WriteCategory.ts';

// ENG-FR-09 — `pipeline can-write --json`. Key order is part of the contract the G2 hook reads.
export interface WriteDecision {
    readonly path: string;
    readonly allowed: boolean;
    readonly category: WriteCategory;
    readonly reason: string;
}
