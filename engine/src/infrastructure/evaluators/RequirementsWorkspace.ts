import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import type { RequirementsDocFile } from './RequirementsDocFile.ts';
import { RequirementsDocument } from '../../domain/RequirementsDocument.ts';
import { GitFileHistory } from '../GitFileHistory.ts';
import { DocsFinder } from './DocsFinder.ts';

// VAL-FR-01 / VAL-FR-02 — every REQUIREMENTS.md under the docs home; the branch's are those changed since the merge-base (OP-V4).
export class RequirementsWorkspace {
    private readonly docsHome: string;
    private readonly base: string;
    private readonly history: GitFileHistory;
    private readonly docs: Array<RequirementsDocFile>;

    public constructor(root: string, docsHome: string, base: string) {
        this.docsHome = docsHome;
        this.base = base;
        this.history = new GitFileHistory(root);
        this.docs = new DocsFinder().find(root, docsHome, 'REQUIREMENTS.md').sort().map((path) => ({
            path: relative(root, path).replaceAll('\\', '/'),
            doc: RequirementsDocument.parse(readFileSync(path, 'utf8')),
        }));
    }

    public all(): ReadonlyArray<RequirementsDocFile> {
        return this.docs;
    }

    public branch(): ReadonlyArray<RequirementsDocFile> {
        const changed = this.history.changedSince(this.base);
        return changed === null ? this.docs : this.docs.filter((file) => changed.has(file.path));
    }

    // Oldest first, ending with the current text.
    public versions(path: string): Array<RequirementsDocument> {
        return this.history.versions(path).map((content) => RequirementsDocument.parse(content));
    }

    public describe(): string {
        return `no REQUIREMENTS.md under ${this.docsHome.replace(/\/+$/, '')}/ changed on this branch (since its merge-base with ${this.base})`;
    }
}
