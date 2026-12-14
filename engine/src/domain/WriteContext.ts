import type { BranchType } from './BranchType.ts';
import type { RoomId } from './RoomId.ts';
import type { TestingMode } from './TestingMode.ts';

// ENG-FR-09 — the part of a run a write decision depends on.
export interface WriteContext {
    readonly branchSlug: string;
    readonly branchType: BranchType;
    readonly ladder: ReadonlyArray<RoomId>;
    readonly room: RoomId;
    readonly mode: TestingMode | null;
    readonly completed: boolean;
    readonly opened: boolean;
}
