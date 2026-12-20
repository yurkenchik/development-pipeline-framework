import { existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { GitFileHistory } from '../GitFileHistory.ts';
import { DocsFinder } from './DocsFinder.ts';

// ENG-FR-12 — a human-only record exists in .pipeline/attestations/<branch>/<stage>/ and, when it attests a fragment,
// is newer than that fragment's last change (stale → GateFailed until re-attested). RC-07, RC-08, SD-02, AR-21.
// "Newer" is read from git history for committed files: a checkout, merge or fresh clone rewrites file times in index
// order, so file times alone would make every attestation look older than the doc it attests. File times are used only
// for what git cannot order: uncommitted edits.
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
        const relativePath = join('.pipeline', 'attestations', context.branchSlug, this.stage, this.fileName);
        const path = join(context.hostRoot, relativePath);
        if (!existsSync(path)) {
            return { verdict: 'GateFailed', detail: `${this.fileName} missing (human writes ${relativePath})` };
        }
        if (this.attests === null) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const artifacts = this.docs.find(context.hostRoot, context.docsHome, this.attests);
        if (artifacts.length === 0) {
            return { verdict: 'GateFailed', detail: `${this.fileName} attests ${this.attests}, which is not under the docs home` };
        }
        const history = new GitFileHistory(context.hostRoot);
        const attestation = { full: path, path: relativePath.replaceAll('\\', '/') };
        const stale = artifacts.some((full) => this.changedAfter(history, { full, path: relative(context.hostRoot, full).replaceAll('\\', '/') }, attestation));
        if (stale) {
            return { verdict: 'GateFailed', detail: `${this.fileName} is stale — ${this.attests} changed after it; re-attest` };
        }
        return { verdict: 'GatePassed', detail: '' };
    }

    // The fragment changed after the attestation was written.
    private changedAfter(history: GitFileHistory, fragment: FileRef, attestation: FileRef): boolean {
        const fragmentCommit = history.isDirty(fragment.path) ? null : history.lastCommit(fragment.path);
        const attestationCommit = history.isDirty(attestation.path) ? null : history.lastCommit(attestation.path);
        if (fragmentCommit === null) {
            // The fragment has an uncommitted edit: a committed attestation predates it; otherwise only file times can tell.
            return attestationCommit !== null || this.mtime(fragment) > this.mtime(attestation);
        }
        if (attestationCommit === null) {
            // Written (or edited) since its last commit, if any: newer unless the file predates the fragment's commit.
            const committedAt = Date.parse(history.lastCommitTime(fragment.path) ?? '');
            return Number.isFinite(committedAt) && this.mtime(attestation) < committedAt;
        }
        return !history.isAncestor(fragmentCommit, attestationCommit);
    }

    private mtime(file: FileRef): number {
        return statSync(file.full).mtimeMs;
    }
}

interface FileRef {
    readonly full: string;
    readonly path: string;
}
