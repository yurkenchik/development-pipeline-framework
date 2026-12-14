import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { git, hostRepo, openRun, pipeline } from '../support/hostRepo.ts';

const REGISTRY = new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url);

describe('SKL-FR-01 / SKL-FR-08 — pipeline check, and on git push', () => {
    // SKL-FR-01-E2E-TST-01
    it('SKL-FR-01-E2E-TST-01: one report over every run; read-only; a broken RunStart fails it', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        const before = readFileSync(join(host, '.pipeline', 'state', 'feature--news-feed.json'), 'utf8');
        const passed = pipeline(host, 'check');
        assert.equal(passed.status, 0, passed.stdout + passed.stderr);
        assert.match(passed.stdout, /^ValidationRun::Check · 1 run · GatePassed/);
        assert.match(passed.stdout, /feature\/news-feed — in Requirements\n {2}GatePassed\s+RunStart/);
        assert.equal(readFileSync(join(host, '.pipeline', 'state', 'feature--news-feed.json'), 'utf8'), before, 'nothing recorded');

        rmSync(join(host, '.claude', 'settings.json'));
        const failed = pipeline(host, 'check');
        assert.equal(failed.status, 1);
        assert.match(failed.stdout, /GateFailed\s+RunStart/);
        assert.match(failed.stdout, /RS-06/);

        const json = JSON.parse(pipeline(host, 'check', '--json').stdout);
        assert.equal(json.verdict, 'GateFailed');
        assert.equal(json.runs[0].branch, 'feature/news-feed');
    });

    // SKL-FR-08-E2E-TST-01
    it('SKL-FR-08-E2E-TST-01: pre-push runs the audit after ci --in-progress — a push that breaks a run\'s RunStart is stopped', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        writeFileSync(join(host, '.pipeline', 'registry.json'), readFileSync(REGISTRY));
        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        const remote = mkdtempSync(join(tmpdir(), 'pipeline-remote-'));
        git(remote, 'init', '-q', '--bare');
        git(host, 'remote', 'add', 'origin', remote);
        const ok = spawnSync('git', ['push', '-q', 'origin', 'feature/news-feed'], { cwd: host, encoding: 'utf8' });
        assert.equal(ok.status, 0, ok.stdout + ok.stderr);

        git(host, 'rm', '-q', '.claude/settings.json');
        git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--no-verify', '-m', 'Removed the hook settings');
        const refused = spawnSync('git', ['push', '-q', 'origin', 'feature/news-feed'], { cwd: host, encoding: 'utf8' });
        assert.notEqual(refused.status, 0);
        assert.match(`${refused.stdout}${refused.stderr}`, /ValidationRun::Check · 1 run · GateFailed/);
        assert.match(refused.stderr, /pipeline pre-push: refused/);
    });
});
