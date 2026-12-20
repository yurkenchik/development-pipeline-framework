import type { BranchType } from '../domain/BranchType.ts';
import type { GateRecord } from '../domain/GateRecord.ts';
import type { RoomId } from '../domain/RoomId.ts';
import type { TestingMode } from '../domain/TestingMode.ts';

// ENG-FR-06 — the stable `pipeline status --json` shape. Key order is part of the contract.
export interface StatusView {
    readonly branch: string;
    readonly branchType: BranchType;
    readonly ladder: ReadonlyArray<RoomId>;
    readonly room: RoomId;
    readonly mode: TestingMode | null;
    readonly slice: string | null;
    readonly roomEnteredAt: string;
    readonly completed: boolean;
    readonly opened: boolean;
    readonly pendingReturn: { readonly escapeId: string; readonly to: RoomId; readonly reason: string; readonly returnTo: RoomId } | null;
    readonly parked: ReadonlyArray<string>;
    readonly open: ReadonlyArray<string>;
    readonly lastGate: GateRecord | null;
    readonly violations: ReadonlyArray<string>;
    readonly drift: number;
    // G2 — what this room's documentation pass will require, so it is known before `advance` (DM-05; DM-06 at Final).
    readonly due: ReadonlyArray<string>;
}
