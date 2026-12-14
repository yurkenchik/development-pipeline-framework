import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { DocsFinder } from './DocsFinder.ts';

// ENG-FR-12 — a human-only record exists in .pipeline/attestations/<branch>/<stage>/ and, when it attests a fragment,
// is newer than that fragment's last change (stale → GateFailed until re-attested). RC-07, RC-08, SD-02, AR-21.
export class AttestationFileEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind = 'attestation';
    private readonly stage: string;
    private readonly fileName: string;
    private readonly attests: string | null;
    private readonly docs = new DocsFinder();

    public constructor(constraintId: string, stage: string, fileName: string, attests: string | null) {
        this.constraintId = constraintId;
        this.stage = stage;
        this.fileName = fileName;
        this.attests = attests;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const relative = join('.pipeline', 'attestations', context.branchSlug, this.stage, this.fileName);
        const path = join(context.hostRoot, relative);
        if (!existsSync(path)) {
            return { verdict: 'GateFailed', detail: `${this.fileName} missing (human writes ${relative})` };
        }
        if (this.attests === null) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const artifacts = this.docs.find(context.hostRoot, context.docsHome, this.attests);
        if (artifacts.length === 0) {
            return { verdict: 'GateFailed', detail: `${this.fileName} attests ${this.attests}, which is not under the docs home` };
        }
        if (this.docs.latestChange(artifacts) > statSync(path).mtimeMs) {
            return { verdict: 'GateFailed', detail: `${this.fileName} is stale — ${this.attests} changed after it; re-attest` };
        }
        return { verdict: 'GatePassed', detail: '' };
    }
}
