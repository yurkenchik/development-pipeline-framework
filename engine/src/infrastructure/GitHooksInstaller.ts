import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

const HOOKS: ReadonlyArray<string> = ['pre-commit', 'commit-msg', 'pre-push'];
const PORTABLE_DIRECTORY = '.githooks';

// CI-FR-11 (OP-C7) / DST-FR-06 — `pipeline githooks install [--check]`. Two modes:
// - portable (the host has the committed shim): `.githooks/`, committed, calling `.pipeline/bin/pipeline` — the same on every clone;
// - machine-local (no shim yet): `.git/pipeline-hooks/`, naming this machine's Node and engine, never committed.
// Installing the portable mode over the machine-local one removes the old folder. Each script runs the engine first, then the
// hook the host already had in <git-common-dir>/hooks/, so a host's own hooks keep working.
export class GitHooksInstaller {
    private readonly root: string;
    private readonly node: string;
    private readonly cli: string;

    public constructor(root: string, node: string, cli: string) {
        this.root = root;
        this.node = node;
        this.cli = cli;
    }

    // DST-FR-06 — the host commits the shim, so its hooks can be committed too.
    public portable(): boolean {
        return existsSync(join(this.root, '.pipeline', 'bin', 'pipeline'));
    }

    public install(): boolean {
        const current = this.hooksPath();
        const wanted = this.configValue();
        if (current !== null && current !== wanted && !this.ours(current)) {
            throw new PipelineRefusal('hooks-path-taken', `core.hooksPath is already '${current}' — another hook manager owns it. Chain '${this.portable() ? '.pipeline/bin/pipeline' : `node "${this.cli}"`} githook <name>' from it, or unset it and install again.`);
        }
        const directory = this.directory();
        mkdirSync(directory, { recursive: true });
        let changed = current !== wanted;
        for (const name of HOOKS) {
            const path = join(directory, name);
            const script = this.script(name);
            if (!existsSync(path) || readFileSync(path, 'utf8') !== script) {
                writeFileSync(path, script);
                changed = true;
            }
            chmodSync(path, 0o755);
        }
        this.git('config', 'core.hooksPath', wanted);
        if (this.portable() && existsSync(this.machineDirectory())) {
            rmSync(this.machineDirectory(), { recursive: true, force: true });
        }
        return changed;
    }

    public check(): Array<string> {
        const current = this.hooksPath();
        const wanted = this.configValue();
        return [...(current === wanted ? [] : [`core.hooksPath is ${current === null ? 'not set' : `'${current}'`}, not ${wanted}`]), ...this.scriptProblems()];
    }

    // DST-FR-11 — the scripts alone; CI checks these in the committed .githooks/.
    public scriptProblems(): Array<string> {
        return HOOKS.filter((name) => {
            const path = join(this.directory(), name);
            return !existsSync(path) || readFileSync(path, 'utf8') !== this.script(name);
        }).map((name) => `${name} is missing or runs another engine`);
    }

    public directory(): string {
        return this.portable() ? join(this.root, PORTABLE_DIRECTORY) : this.machineDirectory();
    }

    // CI-FR-11 — the pre-push green-commit cache lives inside .git in both modes, never in the working tree.
    public cachePath(): string {
        return this.gitPath('pipeline-passed.json');
    }

    private machineDirectory(): string {
        return this.gitPath('pipeline-hooks');
    }

    // Relative in portable mode: git resolves it against the working tree, so it is right on every clone.
    private configValue(): string {
        return this.portable() ? PORTABLE_DIRECTORY : this.machineDirectory();
    }

    private ours(value: string): boolean {
        return value === PORTABLE_DIRECTORY || value === this.machineDirectory();
    }

    private script(name: string): string {
        const engine = this.portable()
            ? `"$(git rev-parse --show-toplevel)/.pipeline/bin/pipeline" githook ${name}`
            : `"${this.node}" "${this.cli}" githook ${name}`;
        // Not `--git-path hooks`: with core.hooksPath set that names our own folder, and the hook would call itself forever.
        const previous = `previous="$(git rev-parse --git-common-dir)/hooks/${name}"`;
        const header = `#!/bin/sh\n# Pipeline git hook (CI-FR-11): feedback only, CI is the authority. Written by 'pipeline githooks install'.\n`;
        if (name === 'pre-push') {
            // git hands pre-push the refs on stdin; both the engine and the previous hook may read it.
            return `${header}input="$(cat)"\nprintf '%s\\n' "$input" | ${engine} "$@" || exit $?\n${previous}\nif [ -x "$previous" ]; then printf '%s\\n' "$input" | "$previous" "$@"; fi\n`;
        }
        return `${header}${engine} "$@" || exit $?\n${previous}\nif [ -x "$previous" ]; then exec "$previous" "$@"; fi\n`;
    }

    private gitPath(name: string): string {
        const path = this.git('rev-parse', '--git-path', name) ?? join('.git', name);
        return isAbsolute(path) ? path : join(this.root, path);
    }

    private hooksPath(): string | null {
        return this.git('config', '--get', 'core.hooksPath');
    }

    private git(...args: Array<string>): string | null {
        const result = spawnSync('git', args, { cwd: this.root, encoding: 'utf8' });
        return result.status === 0 ? result.stdout.trim() : null;
    }
}
