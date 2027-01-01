import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// B8 — a run's own commit range, `<start>..<end>` (full hashes), as `runRange` gives it.
const RANGE = /^([0-9a-f]{40})\.\.([0-9a-f]{40})$/;

// VAL-FR-02 / OP-V4 — what git knows about the host's files: a file's versions, and what changed on the branch.
export class GitFileHistory {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    // B9 — the commit a run's own range ends at; null when `base` is a branch, not a range.
    public static rangeEnd(base: string): string | null {
        return RANGE.exec(base)?.[2] ?? null;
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

    // B8 — a run's own commit range, for checking a run from another branch that is already in this tree (merged):
    // from the parent of the commit that added its state file to the last commit that changed it. Holds through merge,
    // squash and rebase merges. Null when the state file is not in HEAD's history or was added by a root commit.
    public runRange(branchSlug: string): string | null {
        const path = `.pipeline/state/${branchSlug}.json`;
        const added = this.git(['log', '--diff-filter=A', '--format=%H', '--reverse', '--', path])?.split('\n')[0]?.trim();
        const last = this.git(['log', '-1', '--format=%H', '--', path])?.trim();
        if (added === undefined || added.length === 0 || last === undefined || last.length === 0) {
            return null;
        }
        const from = this.git(['rev-parse', '--verify', '--quiet', `${added}^`])?.trim();
        return from === undefined || from.length === 0 ? null : `${from}..${last}`;
    }

    // Paths changed since the merge-base with `base` (committed, staged, unstaged, untracked); null when there is no merge-base.
    // For a run range (B8): the paths the run's own commits changed — its branch line, without merges it took in.
    public changedSince(base: string): ReadonlySet<string> | null {
        const range = RANGE.exec(base);
        if (range !== null) {
            const paths = this.git(['log', '--first-parent', '--no-merges', '--format=', '--name-only', base]) ?? '';
            return new Set(paths.split('\n').filter((path) => path.length > 0));
        }
        const mergeBase = this.mergeBase(base);
        if (mergeBase === null) {
            return null;
        }
        const tracked = this.git(['diff', '--name-only', mergeBase]) ?? '';
        const untracked = this.git(['ls-files', '--others', '--exclude-standard']) ?? '';
        return new Set([...tracked.split('\n'), ...untracked.split('\n')].filter((path) => path.length > 0));
    }

    // VAL-FR-05 — the file as it was at the merge-base with `base`; null when absent there or there is no merge-base.
    public atMergeBase(base: string, path: string): string | null {
        const mergeBase = this.mergeBase(base);
        return mergeBase === null ? null : this.git(['show', `${mergeBase}:${path}`]);
    }

    // B16 — the file's text as a run scoped to `base` sees it: a finished run's (a range) as it was at the range's last
    // commit, otherwise the working tree's; null when it isn't there.
    public asSeenBy(base: string, path: string): string | null {
        const end = GitFileHistory.rangeEnd(base);
        if (end !== null) {
            return this.git(['show', `${end}:${path}`]);
        }
        const file = join(this.root, path);
        return existsSync(file) ? readFileSync(file, 'utf8') : null;
    }

    // B9 — every file under the folder at that commit, host-relative.
    public filesAt(commit: string, folder: string): Array<string> {
        return (this.git(['ls-tree', '-r', '-z', '--name-only', commit, '--', `${folder}/`]) ?? '').split('\0').filter((path) => path.length > 0);
    }

    // ENG-FR-20 — the file's content hash at a commit; null when it isn't there.
    public blobAt(commit: string, path: string): string | null {
        return this.git(['rev-parse', '--verify', '--quiet', `${commit}:${path}`])?.trim() ?? null;
    }

    // ENG-FR-20 — the content hash git would give the file as it is on disk; null when it isn't there.
    public workingBlob(path: string): string | null {
        return existsSync(join(this.root, path)) ? this.git(['hash-object', '--', path])?.trim() ?? null : null;
    }

    // ENG-FR-20 — what changed from an earlier blob to the file at HEAD; null when git no longer has that blob.
    public diffSince(blob: string, path: string): string | null {
        return this.git(['diff', '--no-color', '--no-ext-diff', blob, `HEAD:${path}`]);
    }

    // VAL-FR-05 — ISO time of the last commit touching the path, in the history of `at`; null when never committed.
    public lastCommitTime(path: string, at = 'HEAD'): string | null {
        const time = this.git(['log', '-1', '--format=%cI', at, '--', path])?.trim();
        return time === undefined || time.length === 0 ? null : new Date(time).toISOString();
    }

    // ENG-FR-12 — the last commit touching the path, in the history of `at`; null when never committed.
    public lastCommit(path: string, at = 'HEAD'): string | null {
        const sha = this.git(['log', '-1', '--format=%H', at, '--', path])?.trim();
        return sha === undefined || sha.length === 0 ? null : sha;
    }

    // ENG-FR-12 — `older` is `newer` or one of its ancestors (history order, not clock time).
    public isAncestor(older: string, newer: string): boolean {
        return this.git(['merge-base', '--is-ancestor', older, newer]) !== null;
    }

    // VAL-FR-09 · TS-09 — ISO time of the first commit after the merge-base with `base` touching the path; null when none.
    public firstCommitTimeSince(base: string, path: string): string | null {
        const runRange = RANGE.exec(base);
        const mergeBase = this.mergeBase(base);
        const range = runRange !== null ? base : mergeBase === null ? 'HEAD' : `${mergeBase}..HEAD`;
        const time = this.git(['log', '--reverse', '--format=%cI', range, '--', path])?.split('\n')[0]?.trim();
        return time === undefined || time.length === 0 ? null : new Date(time).toISOString();
    }

    // VAL-FR-05 — the path has uncommitted changes (modified, staged, or untracked).
    public isDirty(path: string): boolean {
        return (this.git(['status', '--porcelain', '--untracked-files=all', '--', path]) ?? '').trim().length > 0;
    }

    // The merge-base with `base`; for a run range, where the run started.
    private mergeBase(base: string): string | null {
        const range = RANGE.exec(base);
        if (range !== null) {
            return range[1] as string;
        }
        const mergeBase = this.git(['merge-base', 'HEAD', base])?.trim();
        return mergeBase === undefined || mergeBase.length === 0 ? null : mergeBase;
    }

    private git(args: ReadonlyArray<string>): string | null {
        try {
            return execFileSync('git', args, { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
        } catch {
            return null;
        }
    }
}
