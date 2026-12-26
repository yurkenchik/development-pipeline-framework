import { relative } from 'node:path';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import { GitFileHistory } from '../GitFileHistory.ts';
import { DocsFinder } from './DocsFinder.ts';

// B9 — the documents of one name as a run sees them. The run being worked on reads the working tree. A finished run from
// another branch reads the tree as it was at the end of its own range: what later runs add or edit is theirs to approve.
export class RunDocuments {
    public readonly end: string | null;
    public readonly history: GitFileHistory;
    private readonly context: EvaluationContext;

    public constructor(context: EvaluationContext) {
        this.context = context;
        this.history = new GitFileHistory(context.hostRoot);
        this.end = GitFileHistory.rangeEnd(scopeOf(context));
    }

    // Every document of that name under the docs home, host-relative.
    public all(fileName: string): Array<string> {
        const { hostRoot, docsHome } = this.context;
        if (docsHome === null) {
            return [];
        }
        return this.end === null
            ? new DocsFinder().find(hostRoot, docsHome, fileName).map((path) => relative(hostRoot, path).replaceAll('\\', '/'))
            : this.history.filesAt(this.end, docsHome.replace(/\/+$/, '')).filter((path) => path.endsWith(`/${fileName}`));
    }

    // Those the run itself changed; all of them when git cannot say (no merge-base).
    public changed(fileName: string): Array<string> {
        const changed = this.history.changedSince(scopeOf(this.context));
        return this.all(fileName).filter((path) => changed === null || changed.has(path));
    }

    // The document's content hash as the run sees it; null when it isn't there.
    public blob(path: string): string | null {
        return this.end === null ? this.history.workingBlob(path) : this.history.blobAt(this.end, path);
    }
}
