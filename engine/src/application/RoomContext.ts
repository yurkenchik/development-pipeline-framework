import type { RoomBrief } from './RoomBrief.ts';
import type { StatusView } from './StatusView.ts';

// HK-FR-06 / HK-FR-07 — what the context hooks know: the run's status and brief, or why there is no run here.
export interface RoomContext {
    readonly branch: string;
    readonly notice: string | null;
    readonly status: StatusView | null;
    readonly brief: RoomBrief | null;
}
