import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RequirementsCheck } from './RequirementsCheck.ts';
import { RequirementsWorkspace } from './RequirementsWorkspace.ts';

// VAL-FR-01..03 — finds the branch's requirements docs and refuses to judge one out of template shape (OP-V6).
export class RequirementsDocEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind;
    private readonly check: RequirementsCheck;

    public constructor(constraintId: string, kind: CheckKind, check: RequirementsCheck) {
        this.constraintId = constraintId;
        this.kind = kind;
        this.check = check;
    }

    public evaluate(context: EvaluationContext): KindResult {
        if (context.docsHome === null) {
            return { verdict: 'GateFailed', detail: 'pipeline.profile names no Documentation home' };
        }
        const workspace = new RequirementsWorkspace(context.hostRoot, context.docsHome, scopeOf(context));
        const docs = workspace.branch();
        if (docs.length === 0) {
            return { verdict: 'GateFailed', detail: workspace.describe() };
        }
        const misshapen = docs.filter((file) => file.doc.shapeProblems().length > 0);
        if (misshapen.length > 0) {
            return { verdict: 'GateFailed', detail: misshapen.map((file) => `not in template shape: ${file.path}: ${file.doc.shapeProblems().join(', ')}`).join('; ') };
        }
        return this.check(docs, workspace);
    }
}
