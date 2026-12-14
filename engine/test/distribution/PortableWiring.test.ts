import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { git, hostRepo, openRun, pipeline } from '../support/hostRepo.ts';
import { REAL_FRAMEWORK, SHIM } from '../support/shimFixture.ts';

const SHIM_HOOK = (event: string): string => `"$CLAUDE_PROJECT_DIR"/.pipeline/bin/pipeline hook ${event} --root "$CLAUDE_PROJECT_DIR"`;

function withShim(host: string): void {
    mkdirSync(join(host, '.pipeline', 'bin'), { recursive: true });
    writeFileSync(join(host, '.pipeline', 'bin', 'pipeline'), readFileSync(SHIM));
    chmodSync(join(host, '.pipeline', 'bin', 'pipeline'), 0o755);
    // DST-FR-11 — a host with the shim carries the framework's skills too (what setup writes).
    for (const skill of ['cl-pipeline', 'cl-pipeline-check']) {
        cpSync(join(REAL_FRAMEWORK, 'skills', skill), join(host, '.claude', 'skills', skill), { recursive: true });
    }
}

// The engine behind the shim is this working copy (DST-FR-03), so no framework repo is needed.
function workingCopyEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...process.env, PIPELINE_FRAMEWORK_DIR: REAL_FRAMEWORK };
    delete env['CI'];
    return env;
}

function hooksPath(repo: string): string {
    return spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
}

function settings(host: string): { hooks: Record<string, Array<{ hooks: Array<{ command: string }> }>> } {
    return JSON.parse(readFileSync(join(host, '.claude', 'settings.json'), 'utf8'));
}

function commands(host: string): Array<string> {
    return Object.values(settings(host).hooks).flat().flatMap((group) => group.hooks.map((hook) => hook.command));
}

describe('DST-FR-05..08 — a host with the shim is wired by repo-relative paths only', () => {
    // DST-FR-05-INT-TST-01
    it('DST-FR-05-INT-TST-01: hooks install writes shim commands; --check names old machine-path entries; install migrates them and keeps foreign hooks; the hook really runs', () => {
        const host = hostRepo('feature/news-feed');
        withShim(host);
        mkdirSync(join(host, '.claude'), { recursive: true });
        writeFileSync(join(host, '.claude', 'settings.json'), JSON.stringify({ hooks: {
            SessionStart: [{ hooks: [{ type: 'command', command: 'node "/Users/someone/framework/engine/src/cli/cli.ts" hook session-start --root "$CLAUDE_PROJECT_DIR"' }] }],
            Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }],
        } }));
        const before = pipeline(host, 'hooks', 'install', '--check');
        assert.equal(before.status, 1);
        assert.match(before.stdout, /SessionStart: uses a machine path \(node "\/Users\/someone\/framework\/engine\/src\/cli\/cli\.ts" …\) — run 'pipeline hooks install' to switch to \.pipeline\/bin\/pipeline/);

        assert.equal(pipeline(host, 'hooks', 'install').status, 0);
        const written = commands(host);
        for (const event of ['session-start', 'user-prompt-submit', 'pre-tool-use', 'post-tool-use']) {
            assert.ok(written.includes(SHIM_HOOK(event)), event);
        }
        assert.ok(written.includes('echo mine'), 'a hook that isn\'t ours stays');
        assert.ok(!written.some((command) => command.includes('cli.ts')), 'no machine path left');
        assert.equal(pipeline(host, 'hooks', 'install', '--check').status, 0);

        const hook = spawnSync('sh', ['-c', SHIM_HOOK('session-start')], { cwd: host, env: { ...workingCopyEnv(), CLAUDE_PROJECT_DIR: host }, input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: host }), encoding: 'utf8' });
        assert.equal(hook.status, 0, hook.stderr);
    });

    // DST-FR-06-E2E-TST-01 · DST-BR-01-E2E-TST-01
    it('DST-FR-06-E2E-TST-01: githooks move to a committed .githooks/ that calls the shim; the old .git/pipeline-hooks is migrated; a fresh clone works after one install', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        assert.ok(existsSync(join(host, '.git', 'pipeline-hooks', 'pre-commit')), 'no shim yet: the machine-local install');

        withShim(host);
        const moved = pipeline(host, 'githooks', 'install');
        assert.equal(moved.status, 0, moved.stderr);
        assert.match(moved.stdout, /\.githooks\/ \(pre-commit, commit-msg, pre-push\) — commit them/);
        assert.equal(hooksPath(host), '.githooks');
        assert.ok(!existsSync(join(host, '.git', 'pipeline-hooks')), 'the old install is removed');
        for (const name of ['pre-commit', 'commit-msg', 'pre-push']) {
            const script = readFileSync(join(host, '.githooks', name), 'utf8');
            assert.match(script, new RegExp(`/\\.pipeline/bin/pipeline" githook ${name}`));
            assert.doesNotMatch(script, /cli\.ts|\/Users\/|\/opt\//, 'nothing machine-specific');
            assert.equal(statSync(join(host, '.githooks', name)).mode & 0o111, 0o111);
        }
        assert.equal(pipeline(host, 'githooks', 'install', '--check').status, 0);

        mkdirSync(join(host, 'src', 'main'), { recursive: true });
        writeFileSync(join(host, 'src', 'main', 'Feed.ts'), 'export {};\n');
        git(host, 'add', 'src');
        const refused = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'Too early'], { cwd: host, env: workingCopyEnv(), encoding: 'utf8' });
        assert.notEqual(refused.status, 0);
        assert.match(refused.stderr, /staged: src\/main\/Feed\.ts — a production path, refused in Requirements/);
        git(host, 'rm', '-q', '--cached', 'src/main/Feed.ts');

        git(host, 'add', '-f', '.githooks', '.pipeline/bin/pipeline');
        git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--no-verify', '-m', 'Wired the pipeline hooks');
        const clone = join(mkdtempSync(join(tmpdir(), 'pipeline-clone-')), 'repo');
        git(tmpdir(), 'clone', '-q', host, clone);
        const fresh = spawnSync(join(clone, '.pipeline', 'bin', 'pipeline'), ['githooks', 'install'], { cwd: clone, env: workingCopyEnv(), encoding: 'utf8' });
        assert.equal(fresh.status, 0, fresh.stderr);
        assert.equal(hooksPath(clone), '.githooks');
        assert.equal(spawnSync('git', ['status', '--porcelain'], { cwd: clone, encoding: 'utf8' }).stdout, '', 'the committed hooks were already right');
    });

    // DST-FR-07-INT-TST-01
    it('DST-FR-07-INT-TST-01: pre-push keeps its green-commit cache inside .git, not next to .githooks/', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        withShim(host);
        writeFileSync(join(host, '.pipeline', 'registry.json'), readFileSync(join(REAL_FRAMEWORK, 'milestones', '06-pipeline-rules', 'registry.json')));
        // SKL-FR-08 — pre-push also audits RunStart, whose RS-06 wants the harness hooks on the shim too.
        assert.equal(pipeline(host, 'hooks', 'install').status, 0);
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        const remote = mkdtempSync(join(tmpdir(), 'pipeline-remote-'));
        git(remote, 'init', '-q', '--bare');
        git(host, 'remote', 'add', 'origin', remote);
        const push = spawnSync('git', ['push', '-q', 'origin', 'feature/news-feed'], { cwd: host, env: workingCopyEnv(), encoding: 'utf8' });
        assert.equal(push.status, 0, push.stderr);
        assert.ok(existsSync(join(host, '.git', 'pipeline-passed.json')));
        assert.ok(!existsSync(join(host, 'pipeline-passed.json')));
    });
});
