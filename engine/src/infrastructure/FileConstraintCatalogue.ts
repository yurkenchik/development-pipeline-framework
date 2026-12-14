import { readFileSync } from 'node:fs';
import type { ConstraintCatalogue } from '../application/ports/ConstraintCatalogue.ts';
import type { Constraint } from '../domain/Constraint.ts';
import type { ConstraintsManifest } from '../domain/ConstraintsManifest.ts';

// ENG-FR-11 — engine/data/constraints.json as the catalogue.
export class FileConstraintCatalogue implements ConstraintCatalogue {
    private readonly constraints: ReadonlyArray<Constraint>;

    public constructor(path: string) {
        this.constraints = (JSON.parse(readFileSync(path, 'utf8')) as ConstraintsManifest).constraints;
    }

    public forMilestone(milestone: number): ReadonlyArray<Constraint> {
        return this.constraints.filter((constraint) => constraint.milestone === milestone);
    }

    public byId(id: string): Constraint | null {
        return this.constraints.find((constraint) => constraint.id === id) ?? null;
    }
}
