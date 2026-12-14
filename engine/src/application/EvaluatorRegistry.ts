import type { CheckKind } from '../domain/CheckKind.ts';
import type { CheckEvaluator } from './ports/CheckEvaluator.ts';

// ENG-FR-12 — the validators that exist. A (constraint, kind) with none here is "validator not built" (FW-DEC-33).
export class EvaluatorRegistry {
    private readonly evaluators: ReadonlyArray<CheckEvaluator>;

    public constructor(evaluators: ReadonlyArray<CheckEvaluator>) {
        this.evaluators = evaluators;
    }

    public find(constraintId: string, kind: CheckKind): CheckEvaluator | null {
        return this.evaluators.find((evaluator) => evaluator.constraintId === constraintId && evaluator.kind === kind) ?? null;
    }
}
