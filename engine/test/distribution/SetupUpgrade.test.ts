import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLI, git } from '../support/hostRepo.ts';
import { fullFramework, REAL_FRAMEWORK } from '../support/shimFixture.ts';

interface Run { status: number | null; stdout: string; stderr: string }

function bareHost(branch: string): string {
    const host = mkdtempSync(join(tmpdir(), 'pipeline-setup-host-'));
    git(host, 'init', '-q', '-b', 'main');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'Initial commit');
    if (branch !== 'main') {
        git(host, 'checkout', '-q', '-b', branch);
    }
    return host;
}

function engine(host: string, cache: string, args: Array<string>, extra: Record<string, string> = {}): Run {
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env['PIPELINE_FRAMEWORK_DIR'];
    delete env['CI'];
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd: host, env: { ...env, PIPELINE_CACHE: cache, ...extra }, encoding: 'utf8' });
    // Refusals go to stderr; the assertions read what the person sees.
    return { status: result.status, stdout: `${result.stdout}${result.stderr}`, stderr: result.stderr };
}

function commitAll(host: string, message: string): void {
    git(host, 'add', '-A', '-f', '--', '.', ':(exclude).pipeline/state', ':(exclude).pipeline/runs');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--no-verify', '-m', message);
}

describe('DST-FR-09/10/15/16 — pipeline setup and pipeline upgrade', () => {
    // DST-FR-09-E2E-TST-01
    it('DST-FR-09-E2E-TST-01: setup pins a version (latest = newest full release), writes shim, lock, profile, skills, registry, both hook sets — from that version, not the running one', () => {
        const framework = fullFramework();
        const host = bareHost('main');
        const cache = mkdtempSync(join(tmpdir(), 'pipeline-setup-cache-'));
        const setup = engine(host, cache, ['setup', framework.url, 'v1.0.0']);
        assert.equal(setup.status, 0, `${setup.stdout}${setup.stderr}`);
        assert.match(setup.stdout, /Set up v1\.0\.0 \(.{7}\) from file:\/\//);
        const lock = readFileSync(join(host, '.pipeline', 'framework.lock'), 'utf8');
        assert.match(lock, new RegExp(`ref v1\\.0\\.0\\ncommit ${framework.commits['v1.0.0']}`));
        assert.match(readFileSync(join(host, 'pipeline.profile'), 'utf8'), new RegExp(`\\| Framework ref \\| \`${framework.url.replaceAll('/', '\\/')}\` @ \`v1\\.0\\.0\``));
        assert.equal(readFileSync(join(host, '.claude', 'skills', 'cl-pipeline', 'SKILL.md'), 'utf8'), '# cl-pipeline 1.0.0\n');
        assert.ok(existsSync(join(host, '.claude', 'skills', 'cl-pipeline-check', 'references', 'notes.md')));
        assert.deepEqual(JSON.parse(readFileSync(join(host, '.pipeline', 'registry.json'), 'utf8')), { version: '1.0.0' });
        assert.ok(existsSync(join(host, '.pipeline', 'bin', 'pipeline')));
        assert.match(setup.stdout, /hooks install: ok/);
        assert.match(setup.stdout, /githooks install: ok/);
        assert.match(setup.stdout, /Next: fill the \{\{placeholders\}\} in pipeline\.profile, run cl-pipeline-init for the rest, then commit/);

        const again = engine(host, cache, ['setup', framework.url, 'v1.0.0']);
        assert.equal(again.status, 1);
        assert.match(again.stdout, /already set up \(v1\.0\.0\) — use 'pipeline upgrade <version \| latest>'/);

        const latest = bareHost('main');
        assert.equal(engine(latest, cache, ['setup', framework.url, 'latest']).status, 0);
        assert.match(readFileSync(join(latest, '.pipeline', 'framework.lock'), 'utf8'), /^ref v2\.0\.0$/m, 'latest skips v1.2.0-rc.1 and writes the concrete tag');
        assert.doesNotMatch(readFileSync(join(latest, 'pipeline.profile'), 'utf8'), /@ `latest`/);

        const unknown = engine(bareHost('main'), cache, ['setup', framework.url, 'v9.9.9']);
        assert.equal(unknown.status, 1);
        assert.match(unknown.stdout, /v9\.9\.9 is not a tag of file:\/\//);
    });

    // DST-FR-09-E2E-TST-03
    it('DST-FR-09-E2E-TST-03: setup warns when .gitignore hides the shim or the lock — names the rule and the fix, still exits 0', () => {
        const framework = fullFramework();
        const cache = mkdtempSync(join(tmpdir(), 'pipeline-setup-cache-'));
        const hidden = bareHost('main');
        writeFileSync(join(hidden, '.gitignore'), 'node_modules/\n.pipeline/\n');
        const warned = engine(hidden, cache, ['setup', framework.url, 'v1.0.0']);
        assert.equal(warned.status, 0, warned.stdout);
        assert.match(warned.stdout, /Warning: \.gitignore hides files that must be committed:\n {2}\.pipeline\/bin\/pipeline — \.gitignore line 2: '\.pipeline\/'\n {2}\.pipeline\/framework\.lock — \.gitignore line 2: '\.pipeline\/'\n/);
        assert.match(warned.stdout, /Fix: change '\.pipeline\/' to '\.pipeline\/\*' and add '!\.pipeline\/bin\/', '!\.pipeline\/framework\.lock', '!\.pipeline\/registry\.json'/);

        const clean = engine(bareHost('main'), cache, ['setup', framework.url, 'v1.0.0']);
        assert.doesNotMatch(clean.stdout, /Warning: \.gitignore/);

        const narrow = bareHost('main');
        writeFileSync(join(narrow, '.gitignore'), '.pipeline/*\n!.pipeline/bin/\n!.pipeline/framework.lock\n!.pipeline/registry.json\n');
        assert.doesNotMatch(engine(narrow, cache, ['setup', framework.url, 'v1.0.0']).stdout, /Warning: \.gitignore/, 'the suggested pattern is enough');
    });

    // DST-FR-09-E2E-TST-02
    it('DST-FR-09-E2E-TST-02: with the real engine behind the shim, setup leaves the Claude Code hooks and committed git hooks portable', () => {
        const framework = fullFramework();
        const host = bareHost('main');
        const cache = mkdtempSync(join(tmpdir(), 'pipeline-setup-cache-'));
        const setup = engine(host, cache, ['setup', framework.url, 'v1.1.0'], { PIPELINE_FRAMEWORK_DIR: REAL_FRAMEWORK });
        assert.equal(setup.status, 0, `${setup.stdout}${setup.stderr}`);
        const settings = readFileSync(join(host, '.claude', 'settings.json'), 'utf8');
        assert.match(settings, /\.pipeline\/bin\/pipeline hook session-start/);
        assert.doesNotMatch(settings, /cli\.ts/);
        assert.ok(existsSync(join(host, '.githooks', 'pre-commit')));
    });

    // DST-FR-10-E2E-TST-01 · DST-FR-15-E2E-TST-01 · DST-FR-16-E2E-TST-01
    it('DST-FR-10-E2E-TST-01: upgrade on a clean infra/ branch shows the notes passed over, then rewrites pin, lock, shim, skills and registry', () => {
        const framework = fullFramework();
        const host = bareHost('main');
        const cache = mkdtempSync(join(tmpdir(), 'pipeline-setup-cache-'));
        assert.equal(engine(host, cache, ['setup', framework.url, 'v1.0.0']).status, 0);
        commitAll(host, 'Set up the pipeline');

        const onMain = engine(host, cache, ['upgrade', 'v1.1.0']);
        assert.equal(onMain.status, 1);
        assert.match(onMain.stdout, /upgrade on its own infra\/ branch \(OP-D4\) — e\.g\. git checkout -b infra\/framework-v1\.1\.0/);

        git(host, 'checkout', '-q', '-b', 'infra/framework');
        writeFileSync(join(host, 'stray.txt'), 'x');
        const dirty = engine(host, cache, ['upgrade', 'v1.1.0']);
        assert.equal(dirty.status, 1);
        assert.match(dirty.stdout, /commit or stash first — an upgrade branch holds nothing else: stray\.txt/);
        git(host, 'clean', '-qf');

        const upgraded = engine(host, cache, ['upgrade', 'latest']);
        assert.equal(upgraded.status, 0, `${upgraded.stdout}${upgraded.stderr}`);
        assert.match(upgraded.stdout, /v1\.0\.0 → v2\.0\.0 — 2 versions, 1 major/);
        assert.match(upgraded.stdout, /### v1\.1\.0 · minor\n\nHow to apply: Apply 1\.1\.0\./);
        assert.match(upgraded.stdout, /Breaking-Changes:/, 'crossing a major says what the commit needs');
        assert.match(readFileSync(join(host, '.pipeline', 'framework.lock'), 'utf8'), new RegExp(`ref v2\\.0\\.0\\ncommit ${framework.commits['v2.0.0']}`));
        assert.match(readFileSync(join(host, 'pipeline.profile'), 'utf8'), /@ `v2\.0\.0`/);
        assert.equal(readFileSync(join(host, '.claude', 'skills', 'cl-pipeline', 'SKILL.md'), 'utf8'), '# cl-pipeline 2.0.0\n');
        assert.deepEqual(JSON.parse(readFileSync(join(host, '.pipeline', 'registry.json'), 'utf8')), { version: '2.0.0' });

        const same = engine(host, cache, ['upgrade', 'v2.0.0']);
        assert.equal(same.status, 0);
        assert.match(same.stdout, /Already on v2\.0\.0/);
    });
});
