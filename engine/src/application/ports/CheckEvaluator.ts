import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';

// ENG-FR-12 — a validator for one check kind of one constraint. G6 adds more of these.
export interface CheckEvaluator {
    readonly constraintId: string;
    readonly kind: CheckKind;
    evaluate(context: EvaluationContext): KindResult;
}
