import type { BranchType } from './BranchType.ts';
import type { BranchTypeDefinition } from './BranchTypeDefinition.ts';
import type { FragmentsDefinition } from './FragmentsDefinition.ts';
import type { RoomDefinition } from './RoomDefinition.ts';
import type { RoomId } from './RoomId.ts';
import type { WriteRule } from './WriteRule.ts';

// ENG-FR-03 — the shape of engine/data/rooms.json.
export interface RoomModelData {
    readonly schemaVersion: number;
    readonly rooms: Readonly<Record<RoomId, RoomDefinition>>;
    readonly passes: Readonly<Record<string, unknown>>;
    readonly protectedBranches: ReadonlyArray<string>;
    readonly branchTypes: Readonly<Record<BranchType, BranchTypeDefinition>>;
    readonly writeTable: Readonly<Record<string, WriteRule>>;
    readonly fragments: FragmentsDefinition;
    readonly alwaysWritable: { readonly paths: ReadonlyArray<string>; readonly currentRoomEvidence: boolean };
    readonly neverWritable: { readonly globs: ReadonlyArray<string> };
}
