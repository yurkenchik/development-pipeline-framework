import type { CheckKind } from './CheckKind.ts';
import type { Severity } from './Severity.ts';

// ENG-FR-11 — one constraint of a milestone's CONSTRAINTS.md, as written to engine/data/constraints.json.
export interface Constraint {
    readonly id: string;
    readonly milestone: number;
    readonly gate: string;
    readonly severity: Severity;
    readonly title: string;
    readonly rules: ReadonlyArray<string>;
    readonly kinds: ReadonlyArray<CheckKind>;
    readonly layer: string;
}
