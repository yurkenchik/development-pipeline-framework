import type { ConstraintCatalogue } from '../../src/application/ports/ConstraintCatalogue.ts';
import type { Constraint } from '../../src/domain/Constraint.ts';

// Test double for the ConstraintCatalogue port.
export class InMemoryCatalogue implements ConstraintCatalogue {
    private readonly constraints: ReadonlyArray<Constraint>;

    public constructor(constraints: ReadonlyArray<Constraint>) {
        this.constraints = constraints;
    }

    public forMilestone(milestone: number): ReadonlyArray<Constraint> {
        return this.constraints.filter((constraint) => constraint.milestone === milestone);
    }

    public byId(id: string): Constraint | null {
        return this.constraints.find((constraint) => constraint.id === id) ?? null;
    }
}
