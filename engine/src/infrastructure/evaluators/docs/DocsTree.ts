import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { GitFileHistory } from '../../GitFileHistory.ts';

// VAL-FR-04 / VAL-FR-05 — the docs home as the documentation checks see it: its capability workspaces, the branch's ones
// (a file changed since the merge-base with the base branch, OP-V4), loose files, and each file's git history.
export class DocsTree {
    public readonly root: string;
    public readonly home: string;
    public readonly base: string;
    public readonly git: GitFileHistory;

    public constructor(root: string, docsHome: string, base: string) {
        this.root = root;
        this.home = docsHome.replace(/\/+$/, '');
        this.base = base;
        this.git = new GitFileHistory(root);
    }

    // Host-relative workspace folders (`docs/<capability>`) holding a file changed on this branch; every workspace without a merge-base.
    public branchWorkspaces(): Array<string> {
        const all = this.workspaces();
        const changed = this.git.changedSince(this.base);
        if (changed === null) {
            return all;
        }
        return all.filter((workspace) => [...changed].some((path) => path.startsWith(`${workspace}/`)));
    }

    public workspaces(): Array<string> {
        const start = join(this.root, this.home);
        if (!existsSync(start)) {
            return [];
        }
        return readdirSync(start, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
            .map((entry) => posix.join(this.home, entry.name)).sort();
    }

    // DOC-006 — files directly in the docs home, outside every workspace.
    public looseFiles(): Array<string> {
        const start = join(this.root, this.home);
        if (!existsSync(start)) {
            return [];
        }
        return readdirSync(start, { withFileTypes: true }).filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
            .map((entry) => posix.join(this.home, entry.name)).sort();
    }

    // Workspace-relative paths of every file in it, recursively.
    public files(workspace: string): Array<string> {
        return this.walk(join(this.root, workspace), '').sort();
    }

    public read(path: string): string | null {
        const file = join(this.root, path);
        return existsSync(file) ? readFileSync(file, 'utf8') : null;
    }

    public exists(path: string): boolean {
        return existsSync(join(this.root, path));
    }

    public describeNone(): string {
        return `no documentation workspace under ${this.home}/ changed on this branch (since its merge-base with ${this.base})`;
    }

    private walk(directory: string, prefix: string): Array<string> {
        if (!existsSync(directory)) {
            return [];
        }
        return readdirSync(directory, { withFileTypes: true }).filter((entry) => !entry.name.startsWith('.')).flatMap((entry) => {
            const relative = prefix.length === 0 ? entry.name : `${prefix}/${entry.name}`;
            return entry.isDirectory() ? this.walk(join(directory, entry.name), relative) : [relative];
        });
    }
}
