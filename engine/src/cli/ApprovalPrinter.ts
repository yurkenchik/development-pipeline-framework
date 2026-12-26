import type { ApprovalResult } from '../application/ApprovalResult.ts';
import type { ApprovalReview, DocumentReview } from '../application/ApprovalReview.ts';

// ENG-FR-20 — what `pipeline approve` shows before it asks, and what it says afterwards.
export class ApprovalPrinter {
    public review(review: ApprovalReview): string {
        const decisions = review.documents.flatMap((document) => document.decisions);
        const lines = [
            ...review.documents.flatMap((document) => [`${review.room} · ${document.path}${this.state(document)}`, ...this.diff(document)]),
            ...(decisions.length === 0
                ? ['Decisions that are hard to reverse: none listed']
                : ['Decisions that are hard to reverse:', ...decisions.map((entry) => `  ${[entry.id, entry.decision].filter((part) => part.length > 0).join('  ')}`)]),
        ];
        return ApprovalPrinter.printable(lines.join('\n'));
    }

    public result(result: ApprovalResult): string {
        if (result.approval === null) {
            return 'Not approved. Nothing was recorded.';
        }
        const documents = result.approval.documents.map((document) => document.path).join(', ');
        return result.outcome === 'unchanged'
            ? `${result.approval.constraintId}: ${documents} — unchanged since the approval of ${result.approval.at}. Nothing was recorded.`
            : `${result.approval.constraintId} approved: ${documents}. A later change to it needs a new approval.`;
    }

    private state(document: DocumentReview): string {
        return document.state === 'new' ? '' : document.state === 'changed' ? ' (changed since you approved it)' : ' (unchanged since you approved it)';
    }

    private diff(document: DocumentReview): Array<string> {
        if (document.state !== 'changed') {
            return [];
        }
        return [document.diff === null ? '  The approved version is no longer in this repository, so its diff cannot be shown. Read the document.' : document.diff.trimEnd()];
    }

    // The text comes from documents the agent may write: a control sequence in one must not hide or rewrite what the human reads.
    private static printable(text: string): string {
        return text.replaceAll('\r\n', '\n').replaceAll(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '\ufffd');
    }
}
