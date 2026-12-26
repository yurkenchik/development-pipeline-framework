import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { RunDocuments } from './RunDocuments.ts';

// ENG-FR-12 — a human-only record exists in .pipeline/attestations/<branch>/<stage>/ and, when it attests a fragment,
// is newer than that fragment's last change (stale → GateFailed until re-attested). RC-07; and SD-02 / AR-21 for
// runs approved with a hand-written file, before `pipeline approve` (ENG-FR-20).
// "Newer" is read from git history for committed files: a checkout, merge or fresh clone rewrites file times in index
// order, so file times alone would make every attestation look older than the doc it attests. File times are used only
// for what git cannot order: uncommitted edits.
// B9 — only the documents the run itself changed count, and for a finished run as they were at the end of its range.
export class AttestationFileEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind = 'attestation';
    private readonly stage: string;
    private readonly fileName: string;
    private readonly attests: string | null;

    public constructor(constraintId: string, stage: string, fileName: string, attests: string | null) {
        this.constraintId = constraintId;
        this.stage = stage;
        this.fileName = fileName;
        this.attests = attests;
    }

    public exists(context: EvaluationContext): boolean {
        return existsSync(join(context.hostRoot, this.relativePath(context)));
    }

    public evaluate(context: EvaluationContext): KindResult {
        const relativePath = this.relativePath(context);
        if (!this.exists(context)) {
            return { verdict: 'GateFailed', detail: `${this.fileName} missing (human writes ${relativePath})` };
        }
        if (this.attests === null) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const documents = new RunDocuments(context);
        if (documents.all(this.attests).length === 0) {
            return { verdict: 'GateFailed', detail: `${this.fileName} attests ${this.attests}, which is not under the docs home` };
        }
        const attestation = relativePath.replaceAll('\\', '/');
        const stale = documents.changed(this.attests).some((fragment) => this.changedAfter(context.hostRoot, documents, fragment, attestation));
        if (stale) {
            return { verdict: 'GateFailed', detail: `${this.fileName} is stale — ${this.attests} changed after it; re-attest` };
        }
        return { verdict: 'GatePassed', detail: '' };
    }

    private relativePath(context: EvaluationContext): string {
        return join('.pipeline', 'attestations', context.branchSlug, this.stage, this.fileName);
    }

    // The fragment changed after the attestation was written.
    private changedAfter(root: string, documents: RunDocuments, fragment: string, attestation: string): boolean {
        const { history, end } = documents;
        const fragmentCommit = end === null && history.isDirty(fragment) ? null : history.lastCommit(fragment, end ?? 'HEAD');
        const attestationCommit = history.isDirty(attestation) ? null : history.lastCommit(attestation);
        if (fragmentCommit === null) {
            // The fragment has an uncommitted edit: a committed attestation predates it; otherwise only file times can tell.
            return attestationCommit !== null || this.mtime(root, fragment) > this.mtime(root, attestation);
        }
        if (attestationCommit === null) {
            // Written (or edited) since its last commit, if any: newer unless the file predates the fragment's commit.
            const committedAt = Date.parse(history.lastCommitTime(fragment, end ?? 'HEAD') ?? '');
            return Number.isFinite(committedAt) && this.mtime(root, attestation) < committedAt;
        }
        return !history.isAncestor(fragmentCommit, attestationCommit);
    }

    private mtime(root: string, path: string): number {
        return statSync(join(root, path)).mtimeMs;
    }
}
