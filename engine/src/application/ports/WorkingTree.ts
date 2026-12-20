import type { TreeSnapshot } from './TreeSnapshot.ts';

// HK-FR-05 — the host's working tree, as far as a Bash command could have changed it.
export interface WorkingTree {
    snapshot(): TreeSnapshot;
    // HK-FR-05 — the file's working-tree content equals its content at HEAD (absent in both counts as equal).
    matchesHead(path: string): boolean;
}
