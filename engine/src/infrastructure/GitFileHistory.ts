import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// VAL-FR-02 / OP-V4 — what git knows about the host's files: a file's versions, and what changed on the branch.
export class GitFileHistory {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    // Oldest first: every committed version of the file in HEAD's history, then the working tree when it differs.
    public versions(path: string): Array<string> {
        const commits = this.git(['log', '--format=%H', '--reverse', '--', path])?.split('\n').filter((sha) => sha.length > 0) ?? [];
        const versions = commits.map((sha) => this.git(['show', `${sha}:${path}`])).filter((content): content is string => content !== null);
        const file = join(this.root, path);
        if (existsSync(file)) {
            const current = readFileSync(file, 'utf8');
            if (versions[versions.length - 1] !== current) {
                versions.push(current);
            }
        }
        return versions;
    }

    // Paths changed since the merge-base with `base` (committed, staged, unstaged, untracked); null when there is no merge-base.
    public changedSince(base: string): ReadonlySet<string> | null {
        const mergeBase = this.git(['merge-base', 'HEAD', base])?.trim();
        if (mergeBase === undefined || mergeBase.length === 0) {
            return null;
        }
        const tracked = this.git(['diff', '--name-only', mergeBase]) ?? '';
        const untracked = this.git(['ls-files', '--others', '--exclude-standard']) ?? '';
        return new Set([...tracked.split('\n'), ...untracked.split('\n')].filter((path) => path.length > 0));
    }

    // VAL-FR-05 — the file as it was at the merge-base with `base`; null when absent there or there is no merge-base.
    public atMergeBase(base: string, path: string): string | null {
        const mergeBase = this.git(['merge-base', 'HEAD', base])?.trim();
        if (mergeBase === undefined || mergeBase.length === 0) {
            return null;
        }
        return this.git(['show', `${mergeBase}:${path}`]);
    }

    // VAL-FR-05 — ISO time of the last commit touching the path; null when never committed.
    public lastCommitTime(path: string): string | null {
        const time = this.git(['log', '-1', '--format=%cI', '--', path])?.trim();
        return time === undefined || time.length === 0 ? null : new Date(time).toISOString();
    }

    // ENG-FR-12 — the last commit touching the path; null when never committed.
    public lastCommit(path: string): string | null {
        const sha = this.git(['log', '-1', '--format=%H', '--', path])?.trim();
        return sha === undefined || sha.length === 0 ? null : sha;
    }

    // ENG-FR-12 — `older` is `newer` or one of its ancestors (history order, not clock time).
    public isAncestor(older: string, newer: string): boolean {
        return this.git(['merge-base', '--is-ancestor', older, newer]) !== null;
    }

    // VAL-FR-09 · TS-09 — ISO time of the first commit after the merge-base with `base` touching the path; null when none.
    public firstCommitTimeSince(base: string, path: string): string | null {
        const mergeBase = this.git(['merge-base', 'HEAD', base])?.trim();
        const range = mergeBase === undefined || mergeBase.length === 0 ? 'HEAD' : `${mergeBase}..HEAD`;
        const time = this.git(['log', '--reverse', '--format=%cI', range, '--', path])?.split('\n')[0]?.trim();
        return time === undefined || time.length === 0 ? null : new Date(time).toISOString();
    }

    // VAL-FR-05 — the path has uncommitted changes (modified, staged, or untracked).
    public isDirty(path: string): boolean {
        return (this.git(['status', '--porcelain', '--untracked-files=all', '--', path]) ?? '').trim().length > 0;
    }

    private git(args: ReadonlyArray<string>): string | null {
        try {
            return execFileSync('git', args, { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
        } catch {
            return null;
        }
    }
}
