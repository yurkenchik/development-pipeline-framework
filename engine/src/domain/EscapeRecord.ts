import type { RoomId } from './RoomId.ts';
import type { TestingMode } from './TestingMode.ts';

// ENG-FR-05 — ESC-NNN · date · from → to · reason · trigger · returned on (ROOMS.md §3.2).
export interface EscapeRecord {
    readonly id: string;
    readonly date: string;
    readonly from: RoomId;
    readonly to: RoomId;
    readonly reason: string;
    readonly trigger: string | null;
    readonly modeAtEscape: TestingMode | null;
    readonly returnedOn: string | null;
}
