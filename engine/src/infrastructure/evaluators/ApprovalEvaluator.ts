import { posix } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { FileApprovalStore } from '../FileApprovalStore.ts';
import { AttestationFileEvaluator } from './AttestationFileEvaluator.ts';
import { RunDocuments } from './RunDocuments.ts';

const APPROVE = 'the human runs `pipeline approve`';

// ENG-FR-20 (FW-DEC-45) — SD-02 / AR-21: the human approved the room's document in the version it has now. Content is compared,
// not time: an edit makes the approval lapse, and putting the approved text back makes it hold again. Compared are the documents
// the approval lists and those the run itself changed, never another run's (B9). A run from before v0.3.0 that has only the
// hand-written file is still checked the old way.
export class ApprovalEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind = 'attestation';
    private readonly stage: string;
    private readonly document: string;
    private readonly earlierFile: string;

    public constructor(constraintId: string, stage: string, document: string, earlierFile: string) {
        this.constraintId = constraintId;
        this.stage = stage;
        this.document = document;
        this.earlierFile = earlierFile;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const approval = new FileApprovalStore(context.hostRoot).find(context.branchSlug, this.stage);
        if (approval === null) {
            return this.withoutApproval(context);
        }
        const documents = new RunDocuments(context);
        const approved = new Map(approval.documents.map((entry) => [entry.path, entry.blob]));
        const problems = approval.documents.flatMap((entry) => {
            const blob = documents.blob(entry.path);
            return blob === entry.blob ? [] : [`${entry.path} ${blob === null ? 'is gone' : 'changed'} since its approval`];
        });
        const home = (context.docsHome ?? '').replace(/\/+$/, '');
        const added = documents.changed(this.document).filter((path) => !approved.has(path) && posix.dirname(posix.dirname(path)) === home);
        problems.push(...added.map((path) => `${path} is not in the approval`));
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: `${problems.join('; ')} — ${APPROVE} again` };
    }

    private withoutApproval(context: EvaluationContext): KindResult {
        const earlier = new AttestationFileEvaluator(this.constraintId, this.stage, this.earlierFile, this.document);
        if (!earlier.exists(context)) {
            return { verdict: 'GateFailed', detail: `waiting for approval: ${APPROVE}` };
        }
        const result = earlier.evaluate(context);
        return result.verdict === 'GatePassed' ? result : { verdict: result.verdict, detail: `${result.detail} — ${APPROVE}` };
    }
}
