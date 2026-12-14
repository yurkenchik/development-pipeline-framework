import type { RoomId } from './RoomId.ts';

// ENG-FR-02 — one line of the run's history.
// CI-FR-14 (OP-C2) — a room move (init, open, advance, escape, complete) also records HEAD and the room the run is in
// after it, so CI can tell which room each commit was made in.
export interface HistoryEntry {
    readonly at: string;
    readonly event: string;
    readonly detail: string;
    readonly head?: string | null;
    readonly room?: RoomId;
}
