import type { RoomId } from './RoomId.ts';

// ENG-FR-09 — a fragment a later room may still touch, and how (e.g. REQUIREMENTS.md status columns in Testing).
export interface FragmentException {
    readonly fragment: string;
    readonly room: RoomId;
    readonly note: string;
}
