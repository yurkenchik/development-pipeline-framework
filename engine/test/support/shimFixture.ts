import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { git } from './hostRepo.ts';

// DST-FR-01..04 — a tiny framework repo (its "engine" prints its version and arguments) and a host holding the shim.
export const SHIM = new URL('../../../distribution/shim/pipeline', import.meta.url).pathname;
export const REAL_FRAMEWORK = new URL('../../../', import.meta.url).pathname;

const FAKE_CLI = (version: string): string =>
    `const args = process.argv.slice(2);\nconsole.log(JSON.stringify({ version: '${version}', args }));\nprocess.exitCode = args[0] === 'fail' ? 3 : 0;\n`;

export interface FakeFramework {
    readonly root: string;
    readonly url: string;
    readonly commits: Record<string, string>;
}

function commitVersion(root: string, version: string): string {
    mkdirSync(join(root, 'engine', 'src', 'cli'), { recursive: true });
    writeFileSync(join(root, 'engine', 'src', 'cli', 'cli.ts'), FAKE_CLI(version));
    git(root, 'add', '-A');
    git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', version);
    return spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
}

export function fakeFramework(): FakeFramework {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-fw-'));
    git(root, 'init', '-q', '-b', 'main');
    const one = commitVersion(root, 'one');
    git(root, 'tag', 'v1.0.0');
    const two = commitVersion(root, 'two');
    git(root, 'tag', 'v1.1.0');
    return { root, url: `file://${root}`, commits: { 'v1.0.0': one, 'v1.1.0': two } };
}

export function moveTag(framework: FakeFramework, tag: string, to: string): void {
    git(framework.root, 'tag', '-f', tag, to);
}

export function shimHost(framework: FakeFramework, ref: string, lock: { ref: string; commit: string } | null): string {
    const host = mkdtempSync(join(tmpdir(), 'pipeline-shim-host-'));
    writeFileSync(join(host, 'pipeline.profile'), `## 1. Host inputs\n\n| Input | Value |\n|-------|-------|\n| Framework ref | \`${framework.url}\` @ \`${ref}\` — what CI fetches |\n`);
    mkdirSync(join(host, '.pipeline', 'bin'), { recursive: true });
    copyFileSync(SHIM, join(host, '.pipeline', 'bin', 'pipeline'));
    chmodSync(join(host, '.pipeline', 'bin', 'pipeline'), 0o755);
    if (lock !== null) {
        writeFileSync(join(host, '.pipeline', 'framework.lock'), `# Written by pipeline init / upgrade — do not edit.\nref ${lock.ref}\ncommit ${lock.commit}\n`);
    }
    return host;
}

export interface ShimRun {
    readonly status: number | null;
    readonly stdout: string;
    readonly stderr: string;
}

export function shimEnv(cache: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env['CI'];
    delete env['GITHUB_ACTIONS'];
    delete env['PIPELINE_FRAMEWORK_DIR'];
    return { ...env, PIPELINE_CACHE: cache, ...extra };
}

export function runShim(host: string, args: Array<string>, env: NodeJS.ProcessEnv): ShimRun {
    const result = spawnSync(join(host, '.pipeline', 'bin', 'pipeline'), args, { cwd: host, env, encoding: 'utf8' });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

export function runShimAsync(host: string, args: Array<string>, env: NodeJS.ProcessEnv): Promise<ShimRun> {
    return new Promise((resolve) => {
        const child = spawn(join(host, '.pipeline', 'bin', 'pipeline'), args, { cwd: host, env });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
        child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
        child.on('close', (status) => resolve({ status, stdout, stderr }));
    });
}

// DST-FR-09/10 — a framework repo with everything setup and upgrade copy: shim, skills, registry, profile template, notes.
export const TEMPLATE = [
    '# Pipeline Profile — `{{project-or-feature-name}}`',
    '',
    '## 1. Host inputs',
    '',
    '| Input | Value |',
    '|-------|-------|',
    '| Test paths (globs) | `src/test/**` |',
    '| Production paths (globs) | `src/main/**` |',
    '| Framework ref | `{{framework repository URL}}` @ `{{release tag or commit SHA}}` — what CI fetches |',
    '',
].join('\n');

function releaseNotes(version: string, bump: string): string {
    return `# v${version}\n\n## Summary\n\nSummary of ${version}.\n\n## What changed\n\n- x\n\n## Why\n\nx\n\n## How to apply\n\nApply ${version}.\n\n## Where\n\nx\n\n## Compatibility\n\n**Bump:** ${bump} — compatible ${version}.\n\n## Provenance\n\nx\n`;
}

export function fullFramework(): FakeFramework {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-fullfw-'));
    git(root, 'init', '-q', '-b', 'main');
    const releases: Array<[string, string]> = [['1.0.0', 'initial'], ['1.1.0', 'minor'], ['1.2.0-rc.1', 'minor'], ['2.0.0', 'major']];
    const commits: Record<string, string> = {};
    for (const [index, [version, bump]] of releases.entries()) {
        mkdirSync(join(root, 'engine', 'src', 'cli'), { recursive: true });
        writeFileSync(join(root, 'engine', 'src', 'cli', 'cli.ts'), FAKE_CLI(version));
        mkdirSync(join(root, 'distribution', 'shim'), { recursive: true });
        copyFileSync(SHIM, join(root, 'distribution', 'shim', 'pipeline'));
        for (const skill of ['cl-pipeline', 'cl-pipeline-check']) {
            mkdirSync(join(root, 'skills', skill, 'references'), { recursive: true });
            writeFileSync(join(root, 'skills', skill, 'SKILL.md'), `# ${skill} ${version}\n`);
            writeFileSync(join(root, 'skills', skill, 'references', 'notes.md'), `${skill} reference\n`);
        }
        mkdirSync(join(root, 'milestones', '06-pipeline-rules', 'profiles'), { recursive: true });
        writeFileSync(join(root, 'milestones', '06-pipeline-rules', 'registry.json'), JSON.stringify({ version }));
        writeFileSync(join(root, 'milestones', '06-pipeline-rules', 'profiles', 'pipeline.profile.template.md'), TEMPLATE);
        mkdirSync(join(root, 'versions'), { recursive: true });
        writeFileSync(join(root, 'versions', `${version}.md`), releaseNotes(version, bump));
        git(root, 'add', '-A');
        git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', version);
        // Annotated tags, as `git tag -a` would make them: ls-remote must peel them to the commit.
        git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'tag', index % 2 === 0 ? '-a' : '-f', `v${version}`, ...(index % 2 === 0 ? ['-m', version] : []));
        commits[`v${version}`] = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
    }
    return { root, url: `file://${root}`, commits };
}
