import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// End-to-end helpers: a scratch git host with a filled profile, and the engine's real command line.
export const ENGINE_ROOT = new URL('../../', import.meta.url).pathname;
export const CLI = join(ENGINE_ROOT, 'src', 'cli', 'cli.ts');

export interface CliResult {
    readonly status: number | null;
    readonly stdout: string;
    readonly stderr: string;
}

export function git(cwd: string, ...args: Array<string>): void {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
}

export function pipeline(cwd: string, ...args: Array<string>): CliResult {
    return pipelineWithInput(cwd, '', ...args);
}

// HK-FR-01 — a hook command reads the harness's JSON from stdin.
export function pipelineWithInput(cwd: string, input: string, ...args: Array<string>): CliResult {
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', input });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

export const PROFILE = [
    '## 1. Host inputs',
    '| Input | Value |',
    '|-------|-------|',
    '| Documentation home | `docs/` |',
    '| Test paths (globs) | `src/test/**` |',
    '| Production paths (globs) | `src/main/**` |',
    '| Slice test command | `node -e "process.exit(0)"` |',
    '| Full-suite command | `node -e "process.exit(0)"` |',
    '| Framework ref | `https://github.com/example/development-pipeline-framework` @ `v0.1.0` |',
    '## 2. Active milestones',
    '| Milestone | Active | Reason if `off` |',
    '|-----------|:------:|-----------------|',
    ...['1 · Requirements Compliance', '2 · System Design', '3 · Architecture', '4 · Documentation Maintenance', '5 · Testing', '6 · Pipeline Rules'].map((name) => `| ${name} | on | |`),
    '## 3. Active rule-sets',
    '| Rule-set | Prefix | Active | Reason if `off` |',
    '|----------|--------|:------:|-----------------|',
    ...['REQ', 'ARC', 'TST', 'FMT', 'ISO', 'DSN', 'DOC'].map((prefix) => `| ${prefix} | \`${prefix}-\` | on | |`),
    '## 7. Check commands',
    '| Constraint(s) | Command |',
    '|---------------|---------|',
    '| `AR-01` · `AR-03` · `AR-05` | `node -e "process.exit(0)"` |',
    '| `TS-06` · `TS-12` · `TS-13` · `TS-14` · `TS-15` · `TS-18` · `TS-26` · `TS-27` · `TS-29` · `TS-31` | `node -e "process.exit(0)"` |',
].join('\n');

export function hostRepo(branch: string): string {
    const dir = mkdtempSync(join(tmpdir(), 'pipeline-host-'));
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'Initial commit');
    git(dir, 'checkout', '-q', '-b', branch);
    writeFileSync(join(dir, 'pipeline.profile'), PROFILE);
    commitAll(dir, 'Created the pipeline profile');
    return dir;
}

// CI-FR-14 — a room move needs the room's work committed (.pipeline/ excepted), as on a real host.
export function commitAll(cwd: string, message: string): void {
    git(cwd, 'add', '-A', '--', '.', ':(exclude).pipeline');
    const staged = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd });
    if (staged.status !== 0) {
        git(cwd, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', message);
    }
}

// ENG-FR-15 / HK-FR-10 — the real opening: hooks installed (RS-06); RunStart fails at init (RS-03 not judged, RS-04 has no validator yet);
// the agent judges RS-03, the human resolves RS-04, and advance re-runs RunStart green.
export function openRun(host: string): void {
    assert.equal(pipeline(host, 'hooks', 'install').status, 0, 'RS-06 — the hooks are installed first');
    assert.equal(pipeline(host, 'init').status, 1, 'RunStart does not pass at init');
    assert.equal(pipeline(host, 'judge', 'RS-03', '--pass').status, 0);
    assert.equal(pipeline(host, 'resolve', 'RS-04', '--as', 'passed', '--reason', 'profile hygiene checked by hand').status, 0);
    commitAll(host, 'Installed the pipeline hooks');
    const opened = pipeline(host, 'advance');
    assert.equal(opened.status, 0, opened.stdout + opened.stderr);
}
