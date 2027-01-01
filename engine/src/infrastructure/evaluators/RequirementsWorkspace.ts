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

    // B11 — the active requirements the run added or reworded: all of a file new on the branch; in an existing file, those whose
    // text differs from the base's (the Re-validation line is not text, RC-09). A finished run answers for its own range only.
    public changedRequirements(): ReadonlyArray<string> {
        return this.branch().flatMap((file) => {
            const active = file.doc.active.map((requirement) => requirement.id);
            const before = this.history.atMergeBase(this.base, file.path);
            const own = this.history.asSeenBy(this.base, file.path);
            const was = new Map(before === null ? [] : RequirementsDocument.parse(before).requirements.map((requirement) => [requirement.id, requirement.body] as const));
            const touched = new Set(RequirementsDocument.parse(own ?? '').requirements.filter((requirement) => was.get(requirement.id) !== requirement.body).map((requirement) => requirement.id));
            return active.filter((id) => touched.has(id));
        });
    }

    // Oldest first, ending with the current text.
    public versions(path: string): Array<RequirementsDocument> {
        return this.history.versions(path).map((content) => RequirementsDocument.parse(content));
    }

    public describe(): string {
        return `no REQUIREMENTS.md under ${this.docsHome.replace(/\/+$/, '')}/ changed on this branch (since its merge-base with ${this.base})`;
    }
}
