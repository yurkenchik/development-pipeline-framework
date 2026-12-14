import type { GateOutcome } from './GateOutcome.ts';

// ENG-FR-04 / ENG-FR-14 — a gate outcome as kept in the state's gate history.
export interface GateRecord extends GateOutcome {
    readonly kind: 'gate' | 'documentation' | 'runStart';
    readonly at: string;
}
