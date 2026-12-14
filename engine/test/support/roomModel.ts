import { RoomModelFile } from '../../src/infrastructure/RoomModelFile.ts';
import type { RoomModel } from '../../src/domain/RoomModel.ts';

// The real engine/data/rooms.json — tests run against the shipped room model, not a copy.
export const ROOMS_JSON_PATH = new URL('../../data/rooms.json', import.meta.url).pathname;

export function loadRoomModel(): RoomModel {
    return new RoomModelFile(ROOMS_JSON_PATH).load();
}
