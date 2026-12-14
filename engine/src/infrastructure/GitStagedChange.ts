import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { StagedChange } from '../application/ports/StagedChange.ts';

// CI-FR-11 — the git index behind the StagedChange port.
export class GitStagedChange implements StagedChange {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    public paths(): ReadonlyArray<string> {
        return (this.run('diff', '--cached', '--name-only', '-z') ?? '').split('\0').filter((path) => path.length > 0);
    }

    public merging(): boolean {
        const path = (this.run('rev-parse', '--git-path', 'MERGE_HEAD') ?? '').trim();
        return path.length > 0 && existsSync(isAbsolute(path) ? path : join(this.root, path));
    }

    public headFile(path: string): string | null {
        return this.run('show', `HEAD:${path}`);
    }

    public stagedFile(path: string): string | null {
        return this.run('show', `:${path}`);
    }

    private run(...args: Array<string>): string | null {
        const result = spawnSync('git', args, { cwd: this.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        return result.status === 0 ? result.stdout : null;
    }
}
