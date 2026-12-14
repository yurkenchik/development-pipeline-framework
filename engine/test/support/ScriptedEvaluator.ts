import type { CheckEvaluator } from '../../src/application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';

// Test double — a validator with a fixed answer.
export class ScriptedEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind;
    private readonly result: KindResult;

    public constructor(constraintId: string, kind: CheckKind, result: KindResult) {
        this.constraintId = constraintId;
        this.kind = kind;
        this.result = result;
    }

    public evaluate(_context: EvaluationContext): KindResult {
        return this.result;
    }
}
