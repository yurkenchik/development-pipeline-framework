import type { RoomId } from './RoomId.ts';

// CI-FR-05 — a room move resolved against the branch's commits: it happened after commit `position`
// (-1 = at or before the base; null = its recorded commit is not on the branch).
export interface RoomMark {
    readonly event: string;
    readonly position: number | null;
    readonly room: RoomId;
    readonly head?: string;
}
