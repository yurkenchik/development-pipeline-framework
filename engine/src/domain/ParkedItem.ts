import type { ParkStatus } from './ParkStatus.ts';
import type { ParkTarget } from './ParkTarget.ts';
import type { RoomId } from './RoomId.ts';

// ENG-FR-07 — PARK-NNN · raised in · belongs to · item · raised by · date (ROOMS.md §4), plus how it ended.
export interface ParkedItem {
    readonly id: string;
    readonly raisedIn: RoomId;
    readonly belongsTo: ParkTarget;
    readonly item: string;
    readonly raisedBy: string;
    readonly date: string;
    readonly status: ParkStatus;
    readonly resolution: string | null;
    readonly resolvedOn: string | null;
}
