import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunRecordStore } from '../application/ports/RunRecordStore.ts';
import type { CoverageMap } from '../domain/CoverageMap.ts';
import type { RunRecord } from '../domain/RunRecord.ts';

// ENG-FR-16 — .pipeline/evidence/<branch-slug>/testing/runs/RUN-NNN.json (git-ignored in the host, FW-DEC-16).
export class FileRunRecordStore implements RunRecordStore {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public save(branchSlug: string, record: RunRecord): void {
        const directory = this.directory(branchSlug);
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, `${record.id}.json`), `${JSON.stringify(record, null, 2)}\n`, { flag: 'wx' });
    }

    public list(branchSlug: string): ReadonlyArray<RunRecord> {
        const directory = this.directory(branchSlug);
        if (!existsSync(directory)) {
            return [];
        }
        return readdirSync(directory).filter((name) => /^RUN-\d+\.json$/.test(name)).sort()
            .map((name) => JSON.parse(readFileSync(join(directory, name), 'utf8')) as RunRecord);
    }

    // VAL-FR-11 · TS-20 — .pipeline/evidence/<branch-slug>/testing/coverage-map.json (engine only).
    public saveCoverageMap(branchSlug: string, map: CoverageMap): void {
        const directory = join(this.root, '.pipeline', 'evidence', branchSlug, 'testing');
        mkdirSync(directory, { recursive: true });
        writeFileSync(join(directory, 'coverage-map.json'), `${JSON.stringify(map, null, 2)}\n`);
    }

    private directory(branchSlug: string): string {
        return join(this.root, '.pipeline', 'evidence', branchSlug, 'testing', 'runs');
    }
}
