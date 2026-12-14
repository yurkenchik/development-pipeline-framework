import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoomBriefSource } from '../application/ports/RoomBriefSource.ts';
import type { RoomBrief } from '../application/RoomBrief.ts';
import type { RoomId } from '../domain/RoomId.ts';
import type { RoomModel } from '../domain/RoomModel.ts';

const PURPOSE = /^\*\*Purpose\.\*\*\s*(.+)$/;
const BELONGS_HEADING = /^##\s+Belongs here/;

// HK-FR-06 / HK-FR-07 — reads the brief file rooms.json names (ROOMS.md §6 format): the Purpose line and the
// "Belongs here / Belongs elsewhere" section up to the next heading.
export class FileRoomBriefSource implements RoomBriefSource {
    private readonly frameworkRoot: string;
    private readonly model: RoomModel;

    public constructor(frameworkRoot: string, model: RoomModel) {
        this.frameworkRoot = frameworkRoot;
        this.model = model;
    }

    public read(room: RoomId): RoomBrief | null {
        const path = this.model.briefPath(room);
        if (path === null) {
            return null;
        }
        const lines = readFileSync(join(this.frameworkRoot, path), 'utf8').split('\n').map((line) => line.trimEnd());
        const purpose = lines.map((line) => PURPOSE.exec(line)?.[1]).find((match) => match !== undefined) ?? '';
        const start = lines.findIndex((line) => BELONGS_HEADING.test(line));
        if (start === -1) {
            return { purpose, belongs: [] };
        }
        const rest = lines.slice(start + 1);
        const end = rest.findIndex((line) => line.startsWith('## '));
        return { purpose, belongs: (end === -1 ? rest : rest.slice(0, end)).filter((line) => line.trim().length > 0) };
    }
}
