import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunList } from '../application/ports/RunList.ts';
import type { StateStore } from '../application/ports/StateStore.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

const SUPPORTED_SCHEMA_VERSION = 1;

// ENG-FR-02 — .pipeline/state/<branch-slug>.json, written atomically (temp file in the same folder + rename).
export class FileStateStore implements StateStore, RunList {
    private readonly directory: string;

    public constructor(hostRoot: string) {
        this.directory = join(hostRoot, '.pipeline', 'state');
    }

    public load(branch: string): RunSnapshot | null {
        const path = this.pathOf(branch);
        return existsSync(path) ? this.read(path) : null;
    }

    // SKL-FR-01 — every <slug>.json in .pipeline/state (temp files skipped).
    public all(): ReadonlyArray<RunSnapshot> {
        if (!existsSync(this.directory)) {
            return [];
        }
        return readdirSync(this.directory).filter((name) => name.endsWith('.json')).map((name) => this.read(join(this.directory, name)));
    }

    private read(path: string): RunSnapshot {
        const parsed = JSON.parse(readFileSync(path, 'utf8')) as { schemaVersion?: unknown };
        if (parsed.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
            throw new PipelineRefusal('unknown-state-schema', `${path} has schemaVersion ${String(parsed.schemaVersion)}; this engine reads ${SUPPORTED_SCHEMA_VERSION}. Update the engine; the state is not guessed.`);
        }
        return parsed as RunSnapshot;
    }

    public save(snapshot: RunSnapshot): void {
        const content = `${JSON.stringify(snapshot, null, 2)}\n`;
        mkdirSync(this.directory, { recursive: true });
        const target = this.pathOf(snapshot.branch);
        const temporary = `${target}.${process.pid}.tmp`;
        try {
            writeFileSync(temporary, content, { flag: 'wx' });
            renameSync(temporary, target);
        } finally {
            rmSync(temporary, { force: true });
        }
    }

    private pathOf(branch: string): string {
        return join(this.directory, `${branch.replaceAll('/', '--')}.json`);
    }
}
