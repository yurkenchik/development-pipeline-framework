import { spawnSync } from 'node:child_process';
import type { BranchHistory } from '../application/ports/BranchHistory.ts';
import type { BranchCommit } from '../domain/BranchCommit.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// CI-FR-05..10 — the git CLI behind the BranchHistory port.
export class GitBranchHistory implements BranchHistory {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    // OP-V4 — the merge-base with the base branch; a CI clone has it only as origin/<base>.
    public mergeBase(baseBranch: string): string {
        for (const candidate of [baseBranch, `origin/${baseBranch}`]) {
            const found = this.run('merge-base', 'HEAD', candidate);
            if (found !== null) {
                return found.trim();
            }
        }
        throw new PipelineRefusal('no-base', `no base branch '${baseBranch}' (nor origin/${baseBranch}) to diff against — fetch it, or pass --base <ref>.`);
    }

    public commits(base: string): ReadonlyArray<BranchCommit> {
        const lines = (this.run('rev-list', '--first-parent', '--reverse', '--parents', `${base}..HEAD`) ?? '').split('\n').filter((line) => line.length > 0);
        return lines.map((line) => {
            const [sha = '', parent, ...others] = line.split(' ');
            const merge = others.length > 0;
            // A merge's --cc diff holds only what differs from every parent: its conflict resolutions.
            const diff = merge ? ['diff-tree', '--cc', '--no-commit-id', '--name-only', '-r', sha] : ['diff-tree', '--no-commit-id', '--name-only', '-r', sha];
            const paths = (this.run(...diff) ?? '').split('\n').filter((path) => path.length > 0);
            const message = (this.run('log', '-1', '--format=%B', sha) ?? '').trim();
            return { sha, paths, message, merge, ...(parent === undefined ? {} : { parent }) };
        });
    }

    public isAncestor(sha: string, of: string): boolean {
        return spawnSync('git', ['merge-base', '--is-ancestor', sha, of], { cwd: this.root, stdio: 'ignore' }).status === 0;
    }

    public fileAt(sha: string, path: string): string | null {
        return this.run('show', `${sha}:${path}`);
    }

    public changedSince(base: string): ReadonlyArray<string> {
        return (this.run('diff', '--name-only', base, 'HEAD') ?? '').split('\n').filter((path) => path.length > 0);
    }

    private run(...args: Array<string>): string | null {
        const result = spawnSync('git', args, { cwd: this.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        return result.status === 0 ? result.stdout : null;
    }
}
