import { readFileSync } from 'node:fs';
import type { RoomModelData } from '../domain/RoomModelData.ts';
import { RoomModel } from '../domain/RoomModel.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// ENG-FR-03 — reads engine/data/rooms.json into a validated RoomModel.
export class RoomModelFile {
    private readonly path: string;

    public constructor(path: string) {
        this.path = path;
    }

    public load(): RoomModel {
        let data: RoomModelData;
        try {
            data = JSON.parse(readFileSync(this.path, 'utf8')) as RoomModelData;
        } catch (error: unknown) {
            throw new PipelineRefusal('invalid-room-model', `Cannot read ${this.path}: ${(error as Error).message}`);
        }
        return new RoomModel(data);
    }
}
