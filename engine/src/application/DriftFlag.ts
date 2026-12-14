import type { RoomId } from '../domain/RoomId.ts';

// HK-FR-08 — what `pipeline drift` logged, and the run's drift count after it.
export interface DriftFlag {
    readonly summary: string;
    readonly belongs: RoomId;
    readonly count: number;
}
