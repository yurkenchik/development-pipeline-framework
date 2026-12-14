import type { Constraint } from '../../domain/Constraint.ts';

// ENG-FR-11 — the constraints of each milestone (engine/data/constraints.json).
export interface ConstraintCatalogue {
    forMilestone(milestone: number): ReadonlyArray<Constraint>;
    byId(id: string): Constraint | null;
}
