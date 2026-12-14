import type { AlignmentRecord } from './AlignmentRecord.ts';
import type { BranchType } from './BranchType.ts';
import type { EscapeRecord } from './EscapeRecord.ts';
import type { GateRecord } from './GateRecord.ts';
import type { HistoryEntry } from './HistoryEntry.ts';
import type { ParkedItem } from './ParkedItem.ts';
import type { RoomId } from './RoomId.ts';
import type { SliceRecord } from './SliceRecord.ts';
import type { TestingMode } from './TestingMode.ts';
import type { Violation } from './Violation.ts';

// ENG-FR-02 — the persisted state of one branch's run (.pipeline/state/<branch-slug>.json).
export interface RunSnapshot {
    readonly schemaVersion: 1;
    readonly branch: string;
    readonly branchType: BranchType;
    readonly ladder: ReadonlyArray<RoomId>;
    readonly ladderOverrideReason: string | null;
    readonly room: RoomId;
    readonly mode: TestingMode | null;
    readonly slice: string | null;
    readonly startedAt: string;
    readonly roomEnteredAt: string;
    readonly completed: boolean;
    readonly opened: boolean;
    readonly profileFingerprint: string | null;
    readonly returnTo: RoomId | null;
    readonly escapes: ReadonlyArray<EscapeRecord>;
    readonly gates: ReadonlyArray<GateRecord>;
    readonly parked: ReadonlyArray<ParkedItem>;
    readonly slices: ReadonlyArray<SliceRecord>;
    readonly violations: ReadonlyArray<Violation>;
    readonly alignments: ReadonlyArray<AlignmentRecord>;
    readonly history: ReadonlyArray<HistoryEntry>;
}
