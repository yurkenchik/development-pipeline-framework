import type { GateOutcome } from '../domain/GateOutcome.ts';
import type { ParkedItem } from '../domain/ParkedItem.ts';
import type { RoomId } from '../domain/RoomId.ts';

// ENG-FR-04 — what one `pipeline advance` did. parkedHere = the items waiting in the room the run is now in (ENG-FR-08).
export interface AdvanceResult {
    readonly moved: boolean;
    readonly from: RoomId;
    readonly to: RoomId;
    readonly completed: boolean;
    readonly outcomes: ReadonlyArray<GateOutcome>;
    readonly parkedHere: ReadonlyArray<ParkedItem>;
}
