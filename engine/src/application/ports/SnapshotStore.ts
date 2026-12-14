import type { TreeSnapshot } from './TreeSnapshot.ts';

// HK-FR-05 — the before-snapshot of one tool call, kept between the PreToolUse and PostToolUse hooks. Used once.
export interface SnapshotStore {
    save(toolUseId: string, snapshot: TreeSnapshot): void;
    take(toolUseId: string): TreeSnapshot | null;
}
