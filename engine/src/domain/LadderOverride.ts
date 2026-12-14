import type { RoomId } from './RoomId.ts';

// ENG-FR-01 — a profile's replacement ladder for a branch type; never without a reason.
export interface LadderOverride {
    readonly ladder: ReadonlyArray<RoomId>;
    readonly reason: string;
}
