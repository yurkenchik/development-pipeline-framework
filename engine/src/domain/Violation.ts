import type { RoomId } from './RoomId.ts';
import type { TestingMode } from './TestingMode.ts';
import type { ViolationStatus } from './ViolationStatus.ts';

// HK-FR-05 — VIO-NNN · date · path · room · command: a write the agent made through Bash that the room refuses.
export interface Violation {
    readonly id: string;
    readonly at: string;
    readonly path: string;
    readonly room: RoomId;
    readonly mode: TestingMode | null;
    readonly command: string;
    readonly reason: string;
    readonly status: ViolationStatus;
    readonly resolution: string | null;
    readonly resolvedOn: string | null;
}
