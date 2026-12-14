import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commitAll, git, hostRepo, openRun, pipeline } from '../support/hostRepo.ts';

function porcelain(cwd: string): string {
    return spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd, encoding: 'utf8' }).stdout;
}

describe('CI-FR-01 / CI-FR-02 — pipeline ci through the command line', () => {
    // CI-FR-01-E2E-TST-01
    it('CI-FR-01-E2E-TST-01: protected branch → exit 0; no committed run → exit 1; --json gives the result', () => {
        const host = hostRepo('feature/news-feed');
        git(host, 'checkout', '-q', 'main');
        const onMain = pipeline(host, 'ci');
        assert.equal(onMain.status, 0, onMain.stderr);
        assert.match(onMain.stdout, /ValidationRun::CI · main · GatePassed/);
        assert.match(onMain.stdout, /protected branch/);

        git(host, 'checkout', '-q', 'feature/news-feed');
        const noRun = pipeline(host, 'ci', '--json');
        assert.equal(noRun.status, 1);
        const result = JSON.parse(noRun.stdout) as { verdict: string; checks: Array<{ summary: string }> };
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.checks[0]?.summary ?? '', /run state not committed/);
    });

    // CI-FR-01-E2E-TST-02
    it('CI-FR-01-E2E-TST-02: a detached HEAD (how CI checks out a PR) needs --branch; with it, the named branch is checked', () => {
        const host = hostRepo('feature/news-feed');
        git(host, 'checkout', '-q', '--detach');
        const detached = pipeline(host, 'ci');
        assert.equal(detached.status, 2);
        assert.match(detached.stderr, /detached HEAD — pass --branch/);

        const named = pipeline(host, 'ci', '--branch', 'feature/news-feed');
        assert.equal(named.status, 1);
        assert.match(named.stdout, /ValidationRun::CI · feature\/news-feed · GateFailed/);
    });

    // CI-FR-02-E2E-TST-01
    it('CI-FR-02-E2E-TST-01: an unfinished run fails with the room it stands in, and ci writes nothing into the host', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        const before = porcelain(host);
        const result = pipeline(host, 'ci');
        assert.equal(result.status, 1);
        assert.match(result.stdout, /in Requirements, not at Final/);
        assert.equal(porcelain(host), before, 'pipeline ci leaves the working tree as it found it');
    });

    // CI-FR-03-E2E-TST-01 / CI-BR-02-E2E-TST-01
    it('CI-FR-03-E2E-TST-01: a state that claims Final is not trusted — the real gates re-run and their failed reports are printed, outside the host', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        const statePath = join(host, '.pipeline', 'state', 'feature--news-feed.json');
        const state = JSON.parse(readFileSync(statePath, 'utf8')) as Record<string, unknown>;
        writeFileSync(statePath, JSON.stringify({ ...state, room: 'final', completed: true }, null, 2));
        const before = porcelain(host);
        const result = pipeline(host, 'ci');
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stdout, /GateFailed\s+Final: ValidationRun::/);
        assert.match(result.stdout, /--- Final ---/, 'the failed gate report is printed in full');
        assert.match(result.stdout, /GateFailed\s+Generated files: \.pipeline\/registry\.json is missing/);
        assert.equal(porcelain(host), before, 'gate reports went to a scratch directory, not .pipeline/runs');
    });

    // CI-FR-05-E2E-TST-01 / CI-FR-07-E2E-TST-01
    it('CI-FR-05-E2E-TST-01: the real history checks — code committed in Requirements is named, every commit runs the suite, --cache keeps the green ones', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        mkdirSync(join(host, 'src', 'main'), { recursive: true });
        writeFileSync(join(host, 'src', 'main', 'Feed.ts'), 'export {};\n');
        commitAll(host, 'Wrote code too early');
        const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: host, encoding: 'utf8' }).stdout.trim();
        const statePath = join(host, '.pipeline', 'state', 'feature--news-feed.json');
        const state = JSON.parse(readFileSync(statePath, 'utf8')) as Record<string, unknown>;
        writeFileSync(statePath, JSON.stringify({ ...state, room: 'final', completed: true }, null, 2));
        const cache = join(mkdtempSync(join(tmpdir(), 'pipeline-ci-cache-')), 'passed.json');

        const result = pipeline(host, 'ci', '--base', 'main', '--cache', cache);
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stdout, new RegExp(`GateFailed\\s+Commit rooms: ${sha}: src/main/Feed\\.ts — a production path, refused in Requirements`));
        assert.match(result.stdout, /GateFailed\s+History replay: .*the state says completed, the history does not/);
        assert.match(result.stdout, /GateFailed\s+Docs-Impact: .*no Docs-Impact trailer/);
        assert.match(result.stdout, /GatePassed\s+Every commit green: `node -e "process.exit\(0\)"` green on 3 commit\(s\)/);
        assert.equal(existsSync(cache), true);
        assert.equal((JSON.parse(readFileSync(cache, 'utf8')) as Array<string>).length, 3, 'the three green commits are cached');

        const again = pipeline(host, 'ci', '--cache', cache);
        assert.match(again.stdout, /green on 3 commit\(s\) \(3 already green\)/);
        assert.equal(pipeline(host, 'ci', '--base', 'trunk').status, 2, 'no such base — a configuration error, never a pass');
    });
});
