import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HostWiring } from '../application/ports/HostWiring.ts';
import type { FrameworkLock } from '../domain/FrameworkLock.ts';
import type { FrameworkRef } from '../domain/FrameworkRef.ts';
import { FrameworkLockFile } from '../domain/FrameworkLock.ts';
import { FrameworkRefRow } from '../domain/FrameworkRefRow.ts';

const SHIM = join('.pipeline', 'bin', 'pipeline');
const LOCK = join('.pipeline', 'framework.lock');
const PROFILE = 'pipeline.profile';
const REGISTRY = join('.pipeline', 'registry.json');
const SKILLS: ReadonlyArray<string> = ['cl-pipeline', 'cl-pipeline-check'];

// DST-FR-09/10 — the host side of setup and upgrade: files copied from the pinned framework folder, then both installs
// run through the new shim, so the install logic is that version's too.
export class FileHostWiring implements HostWiring {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    public hasShim(): boolean {
        return existsSync(join(this.root, SHIM));
    }

    public lock(): FrameworkLock | null {
        const path = join(this.root, LOCK);
        return existsSync(path) ? FrameworkLockFile.parse(readFileSync(path, 'utf8')) : null;
    }

    public pin(): FrameworkRef | null {
        const path = join(this.root, PROFILE);
        return existsSync(path) ? FrameworkRefRow.read(readFileSync(path, 'utf8')) : null;
    }

    public write(frameworkDir: string, repository: string, lock: FrameworkLock): ReadonlyArray<string> {
        mkdirSync(join(this.root, '.pipeline', 'bin'), { recursive: true });
        copyFileSync(join(frameworkDir, 'distribution', 'shim', 'pipeline'), join(this.root, SHIM));
        chmodSync(join(this.root, SHIM), 0o755);
        writeFileSync(join(this.root, LOCK), FrameworkLockFile.render(lock));
        const profilePath = join(this.root, PROFILE);
        const profile = existsSync(profilePath)
            ? readFileSync(profilePath, 'utf8')
            : readFileSync(join(frameworkDir, 'milestones', '06-pipeline-rules', 'profiles', 'pipeline.profile.template.md'), 'utf8');
        writeFileSync(profilePath, FrameworkRefRow.write(profile, repository, lock.ref));
        for (const skill of SKILLS) {
            const target = join(this.root, '.claude', 'skills', skill);
            rmSync(target, { recursive: true, force: true });
            cpSync(join(frameworkDir, 'skills', skill), target, { recursive: true });
        }
        copyFileSync(join(frameworkDir, 'milestones', '06-pipeline-rules', 'registry.json'), join(this.root, REGISTRY));
        return [SHIM, LOCK, PROFILE, ...SKILLS.map((skill) => join('.claude', 'skills', skill)), REGISTRY];
    }

    // DST-FR-09 — `git check-ignore -v` prints `<source>:<line>:<pattern>\t<path>`; a negated pattern means re-included, not hidden.
    public ignored(): ReadonlyArray<{ readonly path: string; readonly rule: string }> {
        const paths = [SHIM, LOCK, REGISTRY, PROFILE, ...SKILLS.map((skill) => join('.claude', 'skills', skill, 'SKILL.md'))];
        const run = spawnSync('git', ['check-ignore', '-v', '--', ...paths], { cwd: this.root, encoding: 'utf8' });
        return (run.stdout ?? '').split('\n').filter((line) => line.includes('\t')).flatMap((line) => {
            const [rule = '', path = ''] = line.split('\t');
            const [source = '', number = ''] = rule.split(':');
            const pattern = rule.split(':').slice(2).join(':');
            return pattern.startsWith('!') ? [] : [{ path, rule: `${source} line ${number}: '${pattern}'` }];
        });
    }

    public install(): ReadonlyArray<{ readonly name: string; readonly ok: boolean; readonly detail: string }> {
        return [['hooks', 'install'], ['githooks', 'install']].map((args) => {
            const run = spawnSync(join(this.root, SHIM), args, { cwd: this.root, encoding: 'utf8' });
            const detail = `${run.stdout ?? ''}${run.stderr ?? ''}`.trim().split('\n').slice(-3).join(' · ');
            return { name: args.join(' '), ok: run.status === 0, detail };
        });
    }
}
