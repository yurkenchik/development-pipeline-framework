import type { RoomId } from './RoomId.ts';
import type { Verdict } from './Verdict.ts';

// ENG-FR-04 — what one gate or documentation pass concluded.
export interface GateOutcome {
    readonly gate: string;
    readonly room: RoomId;
    readonly verdict: Verdict;
    readonly summary: string;
    readonly openItems?: ReadonlyArray<string>;
    readonly report?: string;
}
