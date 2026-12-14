import type { Constraint } from './Constraint.ts';

// ENG-FR-11 — engine/data/constraints.json.
export interface ConstraintsManifest {
    readonly generatedFrom: ReadonlyArray<string>;
    readonly constraints: ReadonlyArray<Constraint>;
}
