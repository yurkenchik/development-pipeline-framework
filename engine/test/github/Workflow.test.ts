import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeFramework, shimHost } from '../support/shimFixture.ts';

const WORKFLOW = readFileSync(new URL('../../../ci/github/pipeline.yml', import.meta.url), 'utf8');

// The fetch step is plain bash between markers, so it runs here exactly as on the runner (minus the runner).
function fetchStep(): string {
    const start = WORKFLOW.indexOf('# >>> fetch-framework');
    const end = WORKFLOW.indexOf('# <<< fetch-framework');
    assert.ok(start > 0 && end > start, 'the fetch step is marked');
    return WORKFLOW.slice(start, end).split('\n').map((line) => line.replace(/^ {10}/, '')).join('\n');
}

function runFetch(host: string): { status: number | null; stdout: string; output: string; cache: string } {
    const temp = mkdtempSync(join(tmpdir(), 'pipeline-wf-temp-'));
    const cache = mkdtempSync(join(tmpdir(), 'pipeline-wf-cache-'));
    const output = join(temp, 'output');
    writeFileSync(output, '');
    const env: NodeJS.ProcessEnv = { ...process.env, RUNNER_TEMP: temp, GITHUB_OUTPUT: output, PIPELINE_CACHE: cache, CI: 'true' };
    delete env['PIPELINE_FRAMEWORK_DIR'];
    const result = spawnSync('bash', ['-c', fetchStep()], { cwd: host, encoding: 'utf8', env });
    return { status: result.status, stdout: `${result.stdout}${result.stderr}`, output: readFileSync(output, 'utf8'), cache };
}

describe('CI-FR-12 — the workflow template', () => {
    // CI-FR-12-UNIT-TST-04
    it('CI-FR-12-UNIT-TST-04: checks out the PR head with full history, fetches the framework, keeps the green-commit cache even on failure, runs the wrapper', () => {
        assert.match(WORKFLOW, /^on:\n {2}pull_request:/m);
        assert.match(WORKFLOW, /ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}\n\s+fetch-depth: 0/);
        assert.match(WORKFLOW, /uses: actions\/cache\/restore@v4/);
        assert.match(WORKFLOW, /if: always\(\)\n\s+uses: actions\/cache\/save@v4/);
        assert.match(WORKFLOW, /run: node "\$\{\{ steps\.framework\.outputs\.path \}\}\/ci\/github\/run-ci\.mjs"/);
        assert.match(WORKFLOW, /path: ~\/\.cache\/pipeline-framework\n\s+key: pipeline-framework-\$\{\{ hashFiles\('\.pipeline\/framework\.lock'\) \}\}/);
        assert.doesNotMatch(WORKFLOW, /pull_request_target/, 'never runs a fork\'s code with secrets');
    });

    // CI-FR-12-INT-TST-02 · DST-FR-07-INT-TST-02
    it('CI-FR-12-INT-TST-02: the fetch step gets the locked commit through the committed shim; a broken pin stops the job with an annotation', () => {
        const framework = fakeFramework();
        const commit = framework.commits['v1.0.0'] as string;
        const fetched = runFetch(shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit }));
        assert.equal(fetched.status, 0, fetched.stdout);
        const path = /^path=(.+)$/m.exec(fetched.output)?.[1] ?? '';
        assert.equal(path, join(fetched.cache, commit));
        assert.match(readFileSync(join(path, 'engine', 'src', 'cli', 'cli.ts'), 'utf8'), /version: 'one'/);

        const rowless = shimHost(framework, 'v1.0.0', { ref: 'v1.0.0', commit });
        writeFileSync(join(rowless, 'pipeline.profile'), '## 1. Host inputs\n');
        const missing = runFetch(rowless);
        assert.equal(missing.status, 1);
        assert.match(missing.stdout, /::error title=pipeline::pipeline: pipeline\.profile has no 'Framework ref' row/);
    });
});
