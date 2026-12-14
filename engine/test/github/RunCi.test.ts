import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { annotations, summary } from '../../../ci/github/run-ci.mjs';
import { git, hostRepo, openRun } from '../support/hostRepo.ts';

const RUN_CI = new URL('../../../ci/github/run-ci.mjs', import.meta.url).pathname;
const RESULT = {
    branch: 'feature/news-feed', verdict: 'GateFailed', skipped: false, checks: [
        { name: 'Run state', verdict: 'GatePassed', summary: 'committed, at Final' },
        { name: 'Commit rooms', verdict: 'GateFailed', summary: 'c2: src/main/Feed.ts — a production path, refused in Design' },
        { name: 'Final', verdict: 'GateFailed', summary: 'ValidationRun::FinalCheck: 1 Blocking failed', reportText: 'ValidationRun::FinalCheck\nTS-01 GateFailed | NEWS-FR-01 has no wrapper' },
        { name: 'Human records', verdict: 'GatePassed', summary: 'for the reviewer: ESC-001 Architecture → Design: port missing' },
    ],
};

describe('CI-FR-12 — the GitHub wrapper turns the engine\'s verdict into annotations and a job summary', () => {
    // CI-FR-12-UNIT-TST-03
    it('CI-FR-12-UNIT-TST-03: one ::error per failed check (newlines escaped), a summary table, failed reports folded in, human records always shown', () => {
        assert.deepEqual(annotations(RESULT), [
            '::error title=pipeline · Commit rooms::c2: src/main/Feed.ts — a production path, refused in Design',
            '::error title=pipeline · Final::ValidationRun::FinalCheck: 1 Blocking failed',
        ]);
        const text = summary(RESULT);
        assert.match(text, /^## ValidationRun::CI · feature\/news-feed · ❌ GateFailed/);
        assert.match(text, /\| Commit rooms \| ❌ GateFailed \| c2: src\/main\/Feed\.ts — a production path, refused in Design \|/);
        assert.match(text, /<details><summary>Final — full report<\/summary>\n\n```text\nValidationRun::FinalCheck\nTS-01 GateFailed \| NEWS-FR-01/);
        assert.match(text, /### For the reviewer \(OP-C1\)\n\nfor the reviewer: ESC-001/);
        assert.equal(annotations({ ...RESULT, checks: [{ name: 'x', verdict: 'GateFailed', summary: 'a\nb%' }] })[0], '::error title=pipeline · x::a%0Ab%25');

        // DST-FR-17 — a newer framework is a warning, never an error.
        const notice = "Framework v2.0.0 is available (you're on v1.0.0; 1 newer release, 1 breaking) — run 'pipeline upgrade latest' on an infra/ branch.\n  v2.0.0 · major — Tighter gates.";
        assert.equal(annotations({ ...RESULT, verdict: 'GatePassed', checks: [], notice }).at(-1), `::warning title=pipeline · framework::${notice.replaceAll('\n', '%0A')}`);
        assert.match(summary({ ...RESULT, notice }), /\n> Framework v2\.0\.0 is available[^\n]*\n>   v2\.0\.0 · major — Tighter gates\.\n/);
    });

    // CI-FR-12-INT-TST-01
    it('CI-FR-12-INT-TST-01: run as the workflow runs it — PR head detached, branch from GITHUB_HEAD_REF — it exits with the engine\'s code and writes the summary', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        git(host, 'checkout', '-q', '--detach');
        const out = mkdtempSync(join(tmpdir(), 'pipeline-gh-'));
        const env = { ...process.env, GITHUB_HEAD_REF: 'feature/news-feed', GITHUB_STEP_SUMMARY: join(out, 'summary.md'), PIPELINE_CI_CACHE: join(out, 'passed.json') };
        const run = spawnSync(process.execPath, [RUN_CI], { cwd: host, env, encoding: 'utf8' });
        assert.equal(run.status, 1, run.stderr);
        assert.match(run.stdout, /::error title=pipeline · Run state::the run is in Requirements, not at Final/);
        assert.match(readFileSync(join(out, 'summary.md'), 'utf8'), /## ValidationRun::CI · feature\/news-feed · ❌ GateFailed/);

        const broken = hostRepo('feature/news-feed');
        writeFileSync(join(broken, 'pipeline.profile'), '');
        mkdirSync(join(broken, '.pipeline', 'state'), { recursive: true });
        writeFileSync(join(broken, '.pipeline', 'state', 'feature--news-feed.json'), '{ not json');
        const failed = spawnSync(process.execPath, [RUN_CI], { cwd: broken, env, encoding: 'utf8' });
        assert.equal(failed.status, 2, 'a configuration error keeps exit 2 — never a pass');
        assert.match(failed.stdout, /::error title=pipeline::/);

        const noBranch = spawnSync(process.execPath, [RUN_CI], { cwd: host, env: { ...env, GITHUB_HEAD_REF: '' }, encoding: 'utf8' });
        assert.equal(noBranch.status, 2);
        assert.match(noBranch.stdout, /::error title=pipeline::GITHUB_HEAD_REF is empty — run on pull_request/);
    });
});
