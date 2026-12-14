import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLI, git, PROFILE } from '../support/hostRepo.ts';
import { fullFramework } from '../support/shimFixture.ts';

interface Run { status: number | null; out: string; ms: number }

function engine(host: string, cache: string, args: Array<string>, input = ''): Run {
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env['PIPELINE_FRAMEWORK_DIR'];
    delete env['CI'];
    const started = Date.now();
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd: host, env: { ...env, PIPELINE_CACHE: cache }, input, encoding: 'utf8' });
    return { status: result.status, out: `${result.stdout}${result.stderr}`, ms: Date.now() - started };
}

function setUp(version: string): { host: string; cache: string; frameworkRoot: string } {
    const framework = fullFramework();
    const host = mkdtempSync(join(tmpdir(), 'pipeline-notice-host-'));
    git(host, 'init', '-q', '-b', 'main');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'Initial commit');
    const cache = mkdtempSync(join(tmpdir(), 'pipeline-notice-cache-'));
    assert.equal(engine(host, cache, ['setup', framework.url, version]).status, 0);
    return { host, cache, frameworkRoot: framework.root };
}

function stamp(cache: string): { checkedAt: string } & Record<string, unknown> {
    const folder = join(cache, '.notices');
    const [file] = readdirSync(folder);
    return JSON.parse(readFileSync(join(folder, file as string), 'utf8'));
}

function ageStamp(cache: string, hours: number): void {
    const folder = join(cache, '.notices');
    const file = join(folder, readdirSync(folder)[0] as string);
    const data = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...data, checkedAt: new Date(Date.now() - hours * 3_600_000).toISOString() }));
}

const NOTICE = /Framework v2\.0\.0 is available \(you're on v1\.0\.0; 2 newer releases, 1 breaking\)[^\n]*\n {2}v1\.1\.0 · minor — Summary of 1\.1\.0\.\n {2}v2\.0\.0 · major — Summary of 2\.0\.0\./;

describe('DST-FR-17 — hosts hear about new framework versions, never blocked by it (OP-D10)', () => {
    // DST-FR-17-E2E-TST-01
    it('DST-FR-17-E2E-TST-01: pipeline notices checks the repository (pre-releases skipped), remembers it for a day, and stays quiet on the newest', () => {
        const { host, cache, frameworkRoot } = setUp('v1.0.0');
        const first = engine(host, cache, ['notices']);
        assert.equal(first.status, 0, first.out);
        assert.match(first.out, NOTICE);
        assert.doesNotMatch(first.out, /rc\.1/);
        const checked = stamp(cache).checkedAt;

        rmSync(frameworkRoot, { recursive: true, force: true });
        const offline = engine(host, cache, ['notices']);
        assert.equal(offline.status, 0);
        assert.match(offline.out, NOTICE, 'within the day: from what was remembered, no network');
        assert.equal(stamp(cache).checkedAt, checked, 'not re-checked within the day');

        ageStamp(cache, 25);
        const stale = engine(host, cache, ['notices']);
        assert.equal(stale.status, 0, 'offline after a day: still no error');
        assert.match(stale.out, NOTICE, 'the last known releases are still true');
        assert.notEqual(stamp(cache).checkedAt, checked, 'the failed check counts, so it is tried once a day, not every time');

        const newest = setUp('v2.0.0');
        assert.match(engine(newest.host, newest.cache, ['notices']).out, /v2\.0\.0 is the newest release/);
    });

    // DST-FR-17-E2E-TST-02
    it('DST-FR-17-E2E-TST-02: session start and pipeline status show the remembered notice without waiting; a stale one is refreshed in the background', async () => {
        const { host, cache } = setUp('v1.0.0');
        assert.equal(engine(host, cache, ['notices']).status, 0);
        const session = engine(host, cache, ['hook', 'session-start', '--root', host], JSON.stringify({ hook_event_name: 'SessionStart', cwd: host }));
        assert.equal(session.status, 0);
        const reply = JSON.parse(session.out);
        assert.match(reply.systemMessage, NOTICE, 'shown to the person');
        assert.match(reply.hookSpecificOutput.additionalContext, /Framework v2\.0\.0 is available/, 'and told to the agent');
        // status needs a run: a real profile (pin kept), then init.
        const pinRow = readFileSync(join(host, 'pipeline.profile'), 'utf8').split('\n').find((line) => line.startsWith('| Framework ref')) as string;
        writeFileSync(join(host, 'pipeline.profile'), PROFILE.replace(/^\| Framework ref .*$/m, pinRow));
        git(host, 'checkout', '-q', '-b', 'feature/news-feed');
        engine(host, cache, ['init']);
        assert.match(engine(host, cache, ['status']).out, /Framework v2\.0\.0 is available/);

        ageStamp(cache, 25);
        const before = stamp(cache).checkedAt;
        const quick = engine(host, cache, ['hook', 'session-start', '--root', host], JSON.stringify({ hook_event_name: 'SessionStart', cwd: host }));
        assert.equal(quick.status, 0);
        assert.match(JSON.parse(quick.out).systemMessage, NOTICE, 'the stale notice is shown right away');
        for (let waited = 0; waited < 15_000 && stamp(cache).checkedAt === before; waited += 250) {
            await new Promise((resolve) => setTimeout(resolve, 250));
        }
        assert.notEqual(stamp(cache).checkedAt, before, 'refreshed in the background');
    });

    // DST-FR-17-E2E-TST-03
    it('DST-FR-17-E2E-TST-03: a host without a pin hears nothing, and session start works as before', () => {
        const host = mkdtempSync(join(tmpdir(), 'pipeline-notice-bare-'));
        git(host, 'init', '-q', '-b', 'main');
        const cache = mkdtempSync(join(tmpdir(), 'pipeline-notice-cache-'));
        assert.match(engine(host, cache, ['notices']).out, /no framework pin/);
        const session = engine(host, cache, ['hook', 'session-start', '--root', host], JSON.stringify({ hook_event_name: 'SessionStart', cwd: host }));
        assert.equal(JSON.parse(session.out).systemMessage, undefined);
        assert.ok(!existsSync(join(cache, '.notices')));
    });
});
