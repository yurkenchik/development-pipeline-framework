import type { GateOutcome } from '../../domain/GateOutcome.ts';
import type { RoomId } from '../../domain/RoomId.ts';
import type { RunSnapshot } from '../../domain/RunSnapshot.ts';

// ENG-FR-04 / ENG-FR-15 — evaluates RunStart, a room's gate, and the documentation pass after it.
export interface GateRunner {
    runRunStart(run: RunSnapshot): GateOutcome;
    runGate(run: RunSnapshot, room: RoomId): GateOutcome;
    runDocumentationPass(run: RunSnapshot, room: RoomId, full: boolean): GateOutcome;
}
