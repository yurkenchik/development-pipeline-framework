import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hostRepo } from '../support/hostRepo.ts';
import { fakeFramework, moveTag, REAL_FRAMEWORK, runShim, runShimAsync, SHIM, shimEnv, shimHost } from '../support/shimFixture.ts';

function cache(): string {
    return mkdtempSync(join(tmpdir(), 'pipeline-cache-'));
}

describe('DST-FR-01..04 — .pipeline/bin/pipeline runs the pinned framework', () => {
    // DST-FR-01-INT-TST-01 · DST-FR-02-INT-TST-01
    it('DST-FR-01-INT-TST-01: first run fetches the locked commit into the machine cache and runs its engine with the arguments and exit code intact; later runs work offline', () => {
        const framework = fakeFramework();
        const host = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit: framework.commits['v1.0.0'] as string });
        const machine = cache();
        const first = runShim(host, ['status', 'two words'], shimEnv(machine));
        assert.equal(first.status, 0, first.stderr);
        assert.deepEqual(JSON.parse(first.stdout), { version: 'one', args: ['status', 'two words'] });
        assert.deepEqual(readdirSync(machine), [framework.commits['v1.0.0']], 'one folder per commit, nothing left over');

        const root = runShim(host, ['--framework-root'], shimEnv(machine));
        assert.equal(root.stdout.trim(), join(machine, framework.commits['v1.0.0'] as string), 'DST-FR-07 — CI asks the shim where the framework is');

        rmSync(framework.root, { recursive: true, force: true });
        const offline = runShim(host, ['fail'], shimEnv(machine));
        assert.equal(offline.status, 3, 'the engine\'s exit code comes through');
        assert.equal(JSON.parse(offline.stdout).version, 'one');
    });

    // DST-FR-02-INT-TST-02
    it('DST-FR-02-INT-TST-02: two hooks starting at once on an empty cache both run; the cache ends with one complete folder', async () => {
        const framework = fakeFramework();
        const host = shimHost(framework, 'v1.1.0', { ref: 'v1.1.0', commit: framework.commits['v1.1.0'] as string });
        const machine = cache();
        const runs = await Promise.all([1, 2, 3].map(() => runShimAsync(host, ['status'], shimEnv(machine))));
        for (const run of runs) {
            assert.equal(run.status, 0, run.stderr);
            assert.equal(JSON.parse(run.stdout).version, 'two');
        }
        assert.deepEqual(readdirSync(machine), [framework.commits['v1.1.0']]);
    });

    // DST-FR-02-INT-TST-03
    it('DST-FR-02-INT-TST-03: a moved tag, a lock for another ref, or no lock is refused with exit 2 — never a silent version change', () => {
        const framework = fakeFramework();
        const one = framework.commits['v1.0.0'] as string;
        const host = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit: one });
        moveTag(framework, 'v1.0.0', framework.commits['v1.1.0'] as string);
        const moved = runShim(host, ['status'], shimEnv(cache()));
        assert.equal(moved.status, 2);
        assert.match(moved.stderr, new RegExp(`tag v1\\.0\\.0 now points at ${framework.commits['v1.1.0']}, but \\.pipeline/framework\\.lock says ${one}`));

        const stale = shimHost(framework, 'v1.1.0', { ref: 'v1.0.0', commit: one });
        const mismatch = runShim(stale, ['status'], shimEnv(cache()));
        assert.equal(mismatch.status, 2);
        assert.match(mismatch.stderr, /pipeline\.profile pins v1\.1\.0 but \.pipeline\/framework\.lock is for v1\.0\.0 — run 'pipeline upgrade v1\.1\.0'/);

        const unlocked = runShim(shimHost(framework, 'v1.0.0', null), ['status'], shimEnv(cache()));
        assert.equal(unlocked.status, 2);
        assert.match(unlocked.stderr, /no \.pipeline\/framework\.lock/);

        const bySha = shimHost(framework, one, { ref: one, commit: one });
        const pinnedSha = runShim(bySha, ['status'], shimEnv(cache()));
        assert.equal(pinnedSha.status, 0, pinnedSha.stderr);
        assert.equal(JSON.parse(pinnedSha.stdout).version, 'one', 'a commit SHA as the ref is its own lock');
    });

    // DST-FR-03-INT-TST-01
    it('DST-FR-03-INT-TST-01: PIPELINE_FRAMEWORK_DIR runs a working copy with a warning on every command; ci and any CI environment refuse it', () => {
        const framework = fakeFramework();
        const host = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit: framework.commits['v1.0.0'] as string });
        const working = mkdtempSync(join(tmpdir(), 'pipeline-working-'));
        mkdirSync(join(working, 'engine', 'src', 'cli'), { recursive: true });
        writeFileSync(join(working, 'engine', 'src', 'cli', 'cli.ts'), 'console.log(JSON.stringify({ version: "working" }));\n');
        const machine = cache();
        const local = runShim(host, ['status'], shimEnv(machine, { PIPELINE_FRAMEWORK_DIR: working }));
        assert.equal(local.status, 0, local.stderr);
        assert.equal(JSON.parse(local.stdout).version, 'working');
        assert.match(local.stderr, new RegExp(`pipeline: using the working copy ${working.replaceAll('/', '\\/')} \\(PIPELINE_FRAMEWORK_DIR\\), not the pinned v1\\.0\\.0`));
        assert.deepEqual(readdirSync(machine), [], 'nothing fetched');

        const ci = runShim(host, ['ci'], shimEnv(machine, { PIPELINE_FRAMEWORK_DIR: working }));
        assert.equal(ci.status, 2);
        assert.match(ci.stderr, /PIPELINE_FRAMEWORK_DIR is refused in CI/);
        const inCi = runShim(host, ['status'], shimEnv(machine, { PIPELINE_FRAMEWORK_DIR: working, CI: 'true' }));
        assert.equal(inCi.status, 2);

        const missing = runShim(host, ['status'], shimEnv(machine, { PIPELINE_FRAMEWORK_DIR: join(working, 'nope') }));
        assert.equal(missing.status, 2);
        assert.match(missing.stderr, /has no engine\/src\/cli\/cli\.ts/);
    });

    // DST-FR-03-E2E-TST-01
    it('DST-FR-03-E2E-TST-01: the real engine runs through the shim (working copy) in a real host', () => {
        const host = hostRepo('feature/news-feed');
        mkdirSync(join(host, '.pipeline', 'bin'), { recursive: true });
        writeFileSync(join(host, '.pipeline', 'bin', 'pipeline'), readFileSync(SHIM));
        chmodSync(join(host, '.pipeline', 'bin', 'pipeline'), 0o755);
        const run = runShim(host, ['init'], shimEnv(cache(), { PIPELINE_FRAMEWORK_DIR: REAL_FRAMEWORK }));
        assert.match(run.stdout, /Pipeline run created on feature\/news-feed/, run.stderr);
        assert.equal(run.status, 1, 'the real exit code: RunStart has not passed in a bare host');
        assert.ok(existsSync(join(host, '.pipeline', 'state')), 'the real engine created the run');
    });

    // DST-FR-04-UNIT-TST-01 · DST-BR-04-UNIT-TST-01
    it('DST-FR-04-UNIT-TST-01: no profile, no Framework ref, an unreachable repository or an old Node → exit 2 with the reason; the shim needs only sh, git and node', () => {
        const framework = fakeFramework();
        const commit = framework.commits['v1.0.0'] as string;
        const noProfile = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit });
        rmSync(join(noProfile, 'pipeline.profile'));
        assert.match(runShim(noProfile, ['status'], shimEnv(cache())).stderr, /no pipeline\.profile/);

        const noRow = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit });
        writeFileSync(join(noRow, 'pipeline.profile'), '## 1. Host inputs\n');
        const rowless = runShim(noRow, ['status'], shimEnv(cache()));
        assert.equal(rowless.status, 2);
        assert.match(rowless.stderr, /pipeline\.profile has no 'Framework ref' row/);

        const host = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit });
        rmSync(framework.root, { recursive: true, force: true });
        const offline = runShim(host, ['status'], shimEnv(cache()));
        assert.equal(offline.status, 2);
        assert.match(offline.stderr, /cannot fetch file:\/\/.+ — first use of v1\.0\.0 on this machine needs the repository/);

        const bin = mkdtempSync(join(tmpdir(), 'pipeline-oldnode-'));
        writeFileSync(join(bin, 'node'), '#!/bin/sh\necho v20.11.1\n');
        chmodSync(join(bin, 'node'), 0o755);
        const old = runShim(host, ['status'], shimEnv(cache(), { PIPELINE_NODE: join(bin, 'node') }));
        assert.equal(old.status, 2);
        assert.match(old.stderr, /Node v20\.11\.1 is too old — the engine needs ≥ 22\.18/);

        const syntax = spawnSync('sh', ['-n', SHIM]);
        assert.equal(syntax.status, 0);
        const body = readFileSync(SHIM, 'utf8').split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');
        assert.doesNotMatch(body, /\b(curl|wget|npm|npx|python|jq)\b/, 'zero dependencies (DST-BR-04)');
    });
});
