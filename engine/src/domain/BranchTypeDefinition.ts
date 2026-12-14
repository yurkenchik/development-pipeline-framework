import type { RoomId } from './RoomId.ts';
import type { TestingMode } from './TestingMode.ts';

// ENG-FR-01 — one branch type entry of rooms.json.
export interface BranchTypeDefinition {
    readonly prefix: string;
    readonly ladder: ReadonlyArray<RoomId>;
    readonly entryMode: TestingMode | null;
    readonly productionWrites?: boolean;
}
