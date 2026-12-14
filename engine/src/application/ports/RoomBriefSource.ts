import type { RoomId } from '../../domain/RoomId.ts';
import type { RoomBrief } from '../RoomBrief.ts';

// HK-FR-06 / HK-FR-07 — reads a room's brief; null for a pass, which has none.
export interface RoomBriefSource {
    read(room: RoomId): RoomBrief | null;
}
