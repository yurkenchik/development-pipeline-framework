import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { FrameworkSource } from '../application/ports/FrameworkSource.ts';
import type { FrameworkLock } from '../domain/FrameworkLock.ts';
import type { VersionNotes } from '../domain/UpgradeNotes.ts';
import { FrameworkVersion } from '../domain/FrameworkVersion.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

const SHA = /^[0-9a-f]{40}$/;

// DST-FR-02 — the same cache the shim uses: $PIPELINE_CACHE, else $XDG_CACHE_HOME/pipeline-framework, else ~/.cache/pipeline-framework.
export function frameworkCacheRoot(): string {
    const env = process.env;
    if ((env['PIPELINE_CACHE'] ?? '').length > 0) {
        return env['PIPELINE_CACHE'] as string;
    }
    return join((env['XDG_CACHE_HOME'] ?? '').length > 0 ? env['XDG_CACHE_HOME'] as string : join(homedir(), '.cache'), 'pipeline-framework');
}

// DST-FR-09/10/15 — tags from `git ls-remote` (annotated tags peeled to their commit), one cache folder per commit.
export class GitFrameworkSource implements FrameworkSource {
    private readonly cache: string;

    public constructor(cache: string = frameworkCacheRoot()) {
        this.cache = cache;
    }

    public resolve(repository: string, ref: string): FrameworkLock {
        if (SHA.test(ref)) {
            return { ref, commit: ref };
        }
        const tags = this.tags(repository);
        if (ref === 'latest') {
            const newest = [...tags.keys()]
                .map((tag) => FrameworkVersion.parse(tag))
                .filter((version): version is FrameworkVersion => version !== null && !version.preRelease)
                .sort((a, b) => b.compare(a))[0];
            if (newest === undefined) {
                throw new PipelineRefusal('unknown-version', `${repository} has no release tags (vX.Y.Z) yet`);
            }
            return { ref: newest.tag(), commit: tags.get(newest.tag()) as string };
        }
        const commit = tags.get(ref);
        if (commit === undefined) {
            throw new PipelineRefusal('unknown-version', `${ref} is not a tag of ${repository} — use a release tag, 'latest', or a full commit SHA`);
        }
        return { ref, commit };
    }

    public fetch(repository: string, lock: FrameworkLock): string {
        const target = join(this.cache, lock.commit);
        if (existsSync(join(target, 'engine', 'src', 'cli', 'cli.ts'))) {
            return target;
        }
        mkdirSync(this.cache, { recursive: true });
        const temp = mkdtempSync(join(this.cache, '.fetch-'));
        try {
            const clone = join(temp, 'framework');
            this.git(temp, 'clone', '--quiet', '--no-checkout', '--', repository, clone);
            this.git(clone, '-c', 'advice.detachedHead=false', 'checkout', '--quiet', lock.commit);
            try {
                renameSync(clone, target);
            } catch (error: unknown) {
                // Another process finished the same commit first: its copy is complete, keep it.
                if (!['ENOTEMPTY', 'EEXIST'].includes((error as NodeJS.ErrnoException).code ?? '')) {
                    throw error;
                }
            }
        } finally {
            rmSync(temp, { recursive: true, force: true });
        }
        return target;
    }

    public notes(frameworkDir: string): ReadonlyArray<VersionNotes> {
        const folder = join(frameworkDir, 'versions');
        if (!existsSync(folder)) {
            return [];
        }
        return readdirSync(folder)
            .filter((name) => name.endsWith('.md') && FrameworkVersion.parse(name.slice(0, -3)) !== null)
            .map((name) => ({ version: name.slice(0, -3), notes: readFileSync(join(folder, name), 'utf8') }));
    }

    private tags(repository: string): Map<string, string> {
        const result = spawnSync('git', ['ls-remote', '--tags', repository], { encoding: 'utf8' });
        if (result.status !== 0) {
            throw new PipelineRefusal('framework-unreachable', `cannot reach ${repository}: ${(result.stderr ?? '').trim()}`);
        }
        const tags = new Map<string, string>();
        for (const line of result.stdout.split('\n')) {
            const [sha, name] = line.split('\t');
            if (sha === undefined || name === undefined || !name.startsWith('refs/tags/')) {
                continue;
            }
            const peeled = name.endsWith('^{}');
            const tag = name.slice('refs/tags/'.length, peeled ? -3 : undefined);
            if (peeled || !tags.has(tag)) {
                tags.set(tag, sha);
            }
        }
        return tags;
    }

    private git(cwd: string, ...args: Array<string>): void {
        const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
        if (result.status !== 0) {
            throw new PipelineRefusal('framework-unreachable', `git ${args[0]} failed: ${(result.stderr ?? '').trim()}`);
        }
    }
}
