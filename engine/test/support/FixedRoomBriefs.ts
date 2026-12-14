import type { RoomBriefSource } from '../../src/application/ports/RoomBriefSource.ts';
import type { RoomBrief } from '../../src/application/RoomBrief.ts';
import type { RoomId } from '../../src/domain/RoomId.ts';

// Test double for the RoomBriefSource port — briefs the test sets per room.
export class FixedRoomBriefs implements RoomBriefSource {
    private readonly briefs = new Map<RoomId, RoomBrief>();

    public set(room: RoomId, brief: RoomBrief): void {
        this.briefs.set(room, brief);
    }

    public read(room: RoomId): RoomBrief | null {
        return this.briefs.get(room) ?? null;
    }
}
