import type { Violation } from '../domain/Violation.ts';
import type { WriteDecision } from '../domain/WriteDecision.ts';

// HK-FR-05 — what one Bash command changed that the room refuses, and the violations recorded for it.
export interface ShellWatchResult {
    readonly unchecked: boolean;
    readonly refused: ReadonlyArray<WriteDecision>;
    readonly violations: ReadonlyArray<Violation>;
}
