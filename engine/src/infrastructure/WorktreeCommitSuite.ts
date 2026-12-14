import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CommitSuite } from '../application/ports/CommitSuite.ts';

const TAIL_LINES = 5;

// CI-FR-07 — each commit's suite runs in a throwaway detached worktree, so the host's working tree (a pre-push run) is
// never touched. The worktree holds only what is committed: the command installs whatever it needs.
export class WorktreeCommitSuite implements CommitSuite {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    public run(sha: string, command: string): { readonly passed: boolean; readonly tail: string } {
        const directory = join(mkdtempSync(join(tmpdir(), 'pipeline-commit-')), 'tree');
        const added = spawnSync('git', ['worktree', 'add', '-q', '--detach', directory, sha], { cwd: this.root, encoding: 'utf8' });
        if (added.status !== 0) {
            throw new Error(`could not check out ${sha} to run the suite: ${added.stderr.trim()}`);
        }
        try {
            const result = spawnSync(command, { cwd: directory, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
            const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split('\n').slice(-TAIL_LINES).join(' | ');
            return { passed: result.status === 0, tail: output };
        } finally {
            spawnSync('git', ['worktree', 'remove', '--force', directory], { cwd: this.root, stdio: 'ignore' });
            rmSync(directory, { recursive: true, force: true });
        }
    }
}
