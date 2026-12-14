import type { TestingMode } from './TestingMode.ts';

// ENG-FR-03 — one room or pass entry of rooms.json.
export interface RoomDefinition {
    readonly kind: 'room' | 'pass';
    readonly title: string;
    readonly milestone: number;
    readonly gate: string;
    readonly brief: string | null;
    readonly modes?: ReadonlyArray<TestingMode>;
    readonly defaultMode?: TestingMode;
    readonly evidenceStage: string;
}
