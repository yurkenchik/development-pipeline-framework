import { execFileSync } from 'node:child_process';
import type { GitRepository } from '../application/ports/GitRepository.ts';

// ENG-FR-01 — the git CLI behind the GitRepository port.
export class GitCliRepository implements GitRepository {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    public currentBranch(): string {
        return this.git('rev-parse', '--abbrev-ref', 'HEAD');
    }

    // CI-FR-14 — null before the first commit.
    public head(): string | null {
        try {
            return this.git('rev-parse', '--verify', '-q', 'HEAD');
        } catch {
            return null;
        }
    }

    // CI-FR-14 — tracked changes (staged or not) and untracked files, host-relative.
    public uncommittedPaths(): ReadonlyArray<string> {
        const raw = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        const entries = raw.split('\0').filter((entry) => entry.length > 0);
        const paths: Array<string> = [];
        for (let index = 0; index < entries.length; index += 1) {
            const entry = entries[index] as string;
            paths.push(entry.slice(3));
            if (entry[0] === 'R' || entry[0] === 'C') {
                index += 1;
            }
        }
        return paths;
    }

    // ENG-FR-18 — the default --root: the git top-level of the working directory.
    public static topLevel(cwd: string): string {
        return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    }

    private git(...args: Array<string>): string {
        return execFileSync('git', args, { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    }
}
