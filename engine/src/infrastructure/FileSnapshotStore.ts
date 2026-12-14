import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SnapshotStore } from '../application/ports/SnapshotStore.ts';
import type { TreeSnapshot } from '../application/ports/TreeSnapshot.ts';

const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

// HK-FR-05 — before-snapshots live in the git folder (<git-dir>/pipeline-hooks/), outside the working tree they describe.
export class FileSnapshotStore implements SnapshotStore {
    private readonly folder: string;

    public constructor(root: string) {
        const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: root, encoding: 'utf8' }).trim();
        this.folder = join(gitDir, 'pipeline-hooks');
    }

    public save(toolUseId: string, snapshot: TreeSnapshot): void {
        if (!SAFE_ID.test(toolUseId)) {
            throw new Error(`tool_use_id '${toolUseId}' is not a plain id`);
        }
        mkdirSync(this.folder, { recursive: true });
        writeFileSync(join(this.folder, `${toolUseId}.json`), JSON.stringify(snapshot));
    }

    public take(toolUseId: string): TreeSnapshot | null {
        if (!SAFE_ID.test(toolUseId)) {
            return null;
        }
        const path = join(this.folder, `${toolUseId}.json`);
        if (!existsSync(path)) {
            return null;
        }
        const snapshot = JSON.parse(readFileSync(path, 'utf8')) as TreeSnapshot;
        rmSync(path);
        return snapshot;
    }
}
