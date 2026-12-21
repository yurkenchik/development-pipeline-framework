import type { CheckEvaluator } from '../../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../../domain/EvaluationContext.ts';
import { scopeOf } from '../../../domain/EvaluationContext.ts';
import type { KindResult } from '../../../domain/KindResult.ts';
import type { DocsCheck } from './DocsCheck.ts';
import { DocsTree } from './DocsTree.ts';

// VAL-FR-04 / VAL-FR-05 — finds the branch's documentation workspaces; none → the check fails (docs move with the work).
export class DocsEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind;
    private readonly check: DocsCheck;

    public constructor(constraintId: string, kind: CheckKind, check: DocsCheck) {
        this.constraintId = constraintId;
        this.kind = kind;
        this.check = check;
    }

    public evaluate(context: EvaluationContext): KindResult {
        if (context.docsHome === null) {
            return { verdict: 'GateFailed', detail: 'pipeline.profile names no Documentation home' };
        }
        const tree = new DocsTree(context.hostRoot, context.docsHome, scopeOf(context));
        const workspaces = tree.branchWorkspaces();
        if (workspaces.length === 0) {
            return { verdict: 'GateFailed', detail: tree.describeNone() };
        }
        return this.check(workspaces, tree, context);
    }
}
