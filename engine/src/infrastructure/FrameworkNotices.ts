import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FrameworkSource } from '../application/ports/FrameworkSource.ts';
import type { Release } from '../domain/VersionNotice.ts';

const DAY_MS = 24 * 3_600_000;

interface Stamp {
    readonly repository: string;
    readonly checkedAt: string;
    readonly latest: string | null;
    readonly releases: ReadonlyArray<Release>;
}

function summaryOf(notes: string): string {
    const match = /^## Summary\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(notes);
    return (match?.[1] ?? '').split('\n').map((line) => line.trim()).filter((line) => line.length > 0).join(' ');
}

// DST-FR-17 — what the repository last said about its releases, remembered per machine for a day in
// <cache>/.notices/<repository hash>.json. Checking reads the newest release's own ledger (versions/), so every summary
// comes from the framework, not from us. A failed check is remembered too: tried once a day, never on every hook.
export class FrameworkNotices {
    private readonly cache: string;
    private readonly source: FrameworkSource;
    private readonly now: () => Date;

    public constructor(cache: string, source: FrameworkSource, now: () => Date) {
        this.cache = cache;
        this.source = source;
        this.now = now;
    }

    public read(repository: string): Stamp | null {
        const path = this.path(repository);
        if (!existsSync(path)) {
            return null;
        }
        try {
            return JSON.parse(readFileSync(path, 'utf8')) as Stamp;
        } catch {
            return null;
        }
    }

    public stale(repository: string): boolean {
        const stamp = this.read(repository);
        return stamp === null || this.now().getTime() - Date.parse(stamp.checkedAt) >= DAY_MS;
    }

    public refresh(repository: string): Stamp {
        const previous = this.read(repository);
        let stamp: Stamp;
        try {
            const latest = this.source.resolve(repository, 'latest');
            const folder = this.source.fetch(repository, latest);
            const releases = this.source.notes(folder).filter((entry) => entry.notes !== null).map((entry) => ({
                version: entry.version,
                bump: /\*\*Bump:\*\*\s*(major|minor|patch|initial)/.exec(entry.notes as string)?.[1] ?? 'unknown',
                summary: summaryOf(entry.notes as string),
            }));
            stamp = { repository, checkedAt: this.now().toISOString(), latest: latest.ref, releases };
        } catch {
            stamp = { repository, checkedAt: this.now().toISOString(), latest: previous?.latest ?? null, releases: previous?.releases ?? [] };
        }
        mkdirSync(join(this.cache, '.notices'), { recursive: true });
        writeFileSync(this.path(repository), `${JSON.stringify(stamp, null, 2)}\n`);
        return stamp;
    }

    private path(repository: string): string {
        return join(this.cache, '.notices', `${createHash('sha256').update(repository).digest('hex').slice(0, 16)}.json`);
    }
}
