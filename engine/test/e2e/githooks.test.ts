import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { git, hostRepo, openRun, pipeline } from '../support/hostRepo.ts';

interface GitResult {
    readonly status: number | null;
    readonly output: string;
}

function gitRun(cwd: string, ...args: Array<string>): GitResult {
    const result = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function write(host: string, path: string, content: string): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

function hooksDir(host: string): string {
    return join(realpathSync(host), '.git', 'pipeline-hooks');
}

describe('CI-FR-11 — pipeline githooks install, and the hooks through real git', () => {
    // CI-FR-11-INT-TST-01
    it('CI-FR-11-INT-TST-01: install points core.hooksPath at .git/pipeline-hooks, idempotently; --check sees a change; a foreign hooksPath is not clobbered', () => {
        const host = hostRepo('feature/news-feed');
        assert.equal(pipeline(host, 'githooks', 'install', '--check').status, 1);
        const installed = pipeline(host, 'githooks', 'install');
        assert.equal(installed.status, 0, installed.stderr);
        assert.match(installed.stdout, /pre-commit, commit-msg, pre-push/);
        assert.equal(spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: host, encoding: 'utf8' }).stdout.trim(), hooksDir(host));
        for (const name of ['pre-commit', 'commit-msg', 'pre-push']) {
            assert.ok((statSync(join(hooksDir(host), name)).mode & 0o111) !== 0, `${name} is executable`);
        }
        assert.match(pipeline(host, 'githooks', 'install').stdout, /already installed/);
        assert.equal(pipeline(host, 'githooks', 'install', '--check').status, 0);
        assert.equal(spawnSync('git', ['status', '--porcelain'], { cwd: host, encoding: 'utf8' }).stdout, '', 'nothing is written into the working tree');

        git(host, 'config', 'core.hooksPath', '.husky');
        assert.equal(pipeline(host, 'githooks', 'install', '--check').status, 1);
        const refused = pipeline(host, 'githooks', 'install');
        assert.equal(refused.status, 1);
        assert.match(refused.stderr, /core\.hooksPath is already '\.husky'/);
    });

    // CI-FR-11-E2E-TST-01
    it('CI-FR-11-E2E-TST-01: a commit outside the room is stopped by pre-commit; the hook a host already had still runs after ours', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        write(host, '.git/hooks/pre-commit', '#!/bin/sh\necho previous > "$(git rev-parse --show-toplevel)/.git/previous-ran"\n');
        chmodSync(join(host, '.git', 'hooks', 'pre-commit'), 0o755);
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);

        write(host, 'src/main/Feed.ts', 'export {};\n');
        git(host, 'add', '-A');
        const refused = gitRun(host, 'commit', '-q', '-m', 'Too early\n\nDocs-Impact: none — x');
        assert.notEqual(refused.status, 0);
        assert.match(refused.output, /staged: src\/main\/Feed\.ts — a production path, refused in Requirements/);
        assert.match(refused.output, /--no-verify skips this hook; CI does not/);
        assert.equal(existsSync(join(host, '.git', 'previous-ran')), false, 'ours failed first');

        git(host, 'rm', '-q', '--cached', 'src/main/Feed.ts');
        write(host, 'docs/news-feed/REQUIREMENTS.md', '# News feed\n');
        git(host, 'add', 'docs');
        const accepted = gitRun(host, 'commit', '-q', '-m', 'Wrote requirements');
        assert.equal(accepted.status, 0, accepted.output);
        assert.equal(readFileSync(join(host, '.git', 'previous-ran'), 'utf8').trim(), 'previous');
    });

    // CI-FR-11-E2E-TST-02
    it('CI-FR-11-E2E-TST-02: commit-msg stops a code commit without Docs-Impact', () => {
        const host = hostRepo('test/feed-wrappers');
        openRun(host);
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        write(host, 'src/test/feed.test.ts', '// NEWS-FR-01-UNIT-TST-01\n');
        git(host, 'add', '-A');
        const bare = gitRun(host, 'commit', '-q', '-m', 'Wrote a wrapper');
        assert.notEqual(bare.status, 0);
        assert.match(bare.output, /no Docs-Impact trailer/);
        const declared = gitRun(host, 'commit', '-q', '-m', 'Wrote a wrapper\n\nDocs-Impact: none — tests only');
        assert.equal(declared.status, 0, declared.output);
    });

    // CI-FR-11-E2E-TST-03
    it('CI-FR-11-E2E-TST-03: pre-push runs ci --in-progress — a mid-run push goes through; a commit made with --no-verify outside its room is stopped', () => {
        const host = hostRepo('feature/news-feed');
        const remote = mkdtempSync(join(tmpdir(), 'pipeline-remote-'));
        git(remote, 'init', '-q', '--bare');
        git(host, 'remote', 'add', 'origin', remote);
        git(host, 'push', '-q', 'origin', 'main');
        openRun(host);
        write(host, '.pipeline/registry.json', readFileSync(new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url), 'utf8'));
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        git(host, 'add', '-A');
        assert.equal(gitRun(host, 'commit', '-q', '-m', 'Committed the run state').status, 0);

        const pushed = gitRun(host, 'push', '-q', 'origin', 'feature/news-feed');
        assert.equal(pushed.status, 0, pushed.output);
        assert.ok(existsSync(join(host, '.git', 'pipeline-passed.json')), 'green commits are cached inside .git');

        write(host, 'src/main/Feed.ts', 'export {};\n');
        git(host, 'add', '-A');
        assert.equal(gitRun(host, 'commit', '-q', '--no-verify', '-m', 'Sneaked code in').status, 0);
        const stopped = gitRun(host, 'push', '-q', 'origin', 'feature/news-feed');
        assert.notEqual(stopped.status, 0);
        assert.match(stopped.output, /GateFailed\s+Commit rooms: \w+: src\/main\/Feed\.ts — a production path, refused in Requirements/);
    });
});
