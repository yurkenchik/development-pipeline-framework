import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import type { SliceRecord } from '../../src/domain/SliceRecord.ts';
import { GreenWithFullSuiteEvaluator } from '../../src/infrastructure/evaluators/GreenWithFullSuiteEvaluator.ts';
import { RedBeforeGreenEvaluator } from '../../src/infrastructure/evaluators/RedBeforeGreenEvaluator.ts';
import { TestingEvaluators } from '../../src/infrastructure/evaluators/TestingEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { tracedHost } from '../support/codeTrace.ts';
import { hostRepo } from '../support/hostRepo.ts';

const SLICE: SliceRecord = { id: 'NEWS-FR-01', startedAt: 't', requirementHash: 'r', redRunId: 'RUN-001', redTestHash: 'h', greenRunId: 'RUN-002', fullRunId: 'RUN-003', doneAt: 't2', reproImpossible: false };

function context(root: string, snapshot: Partial<RunSnapshot>, ci: boolean): EvaluationContext {
    const run = { branch: 'feature/news-feed', branchType: 'feature', room: 'testing', ladder: ['requirements', 'design', 'architecture', 'testing', 'final'],
        slice: null, slices: [], gates: [], history: [], alignments: [], ...snapshot } as unknown as RunSnapshot;
    return { hostRoot: root, branchSlug: 'feature--news-feed', run, docsHome: 'docs', full: true, profile: DEFAULT_PROFILE, ci };
}

function testing(id: string, kind: CheckKind): { evaluate(context: EvaluationContext): { verdict: string; detail: string } } {
    const evaluator = new TestingEvaluators().all().find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined);
    return evaluator;
}

// Run records stay on the developer's machine (FW-DEC-16): in CI their parts are held by Layer 1 and by CI's own checks.
describe('CI-FR-15 — in CI, what only local run records can prove is not asked of them', () => {
    // CI-FR-15-UNIT-TST-01
    it('CI-FR-15-UNIT-TST-01: TS-02 and TS-03 with no records — locally they fail, in CI they pass on what the committed state shows', () => {
        const empty = mkdtempSync(join(tmpdir(), 'pipeline-ci-mode-'));
        const done = { slices: [SLICE] };
        assert.equal(new RedBeforeGreenEvaluator().evaluate(context(empty, done, false)).verdict, 'GateFailed');
        const red = new RedBeforeGreenEvaluator().evaluate(context(empty, done, true));
        assert.equal(red.verdict, 'GatePassed');
        assert.match(red.detail, /red runs are local records \(FW-DEC-16\), held at Layer 1; CI checks the commit order \(CI-FR-06\)/);

        assert.equal(new GreenWithFullSuiteEvaluator().evaluate(context(empty, done, false)).verdict, 'GateFailed');
        const green = new GreenWithFullSuiteEvaluator().evaluate(context(empty, done, true));
        assert.equal(green.verdict, 'GatePassed');
        assert.match(green.detail, /CI runs the full suite on every commit \(CI-FR-07\)/);
        const open = new GreenWithFullSuiteEvaluator().evaluate(context(empty, { slice: 'NEWS-FR-01', slices: [{ ...SLICE, doneAt: null }] }, true));
        assert.equal(open.verdict, 'GateFailed', 'an open slice is in the committed state — CI still fails it');
    });

    // CI-FR-15-UNIT-TST-02
    it('CI-FR-15-UNIT-TST-02: TS-04 evidence, TS-05 and TS-21 drop only their run-record parts in CI', () => {
        const host = hostRepo('feature/news-feed');
        tracedHost(host);
        const before = { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-INT-TST-01', 'NEWS-FR-01-UNIT-TST-01'] };
        const aligned = { alignments: [{ startedAt: 't', fromRunId: 'RUN-001', before, endedAt: 't2', endRunId: 'RUN-002', after: before }] };
        assert.equal(testing('TS-04', 'evidence').evaluate(context(host, aligned as never, false)).verdict, 'GateFailed');
        assert.equal(testing('TS-04', 'evidence').evaluate(context(host, aligned as never, true)).verdict, 'GatePassed');

        assert.equal(testing('TS-05', 'mechanical').evaluate(context(host, {}, true)).verdict, 'GatePassed');

        const slices = { slices: [SLICE, { ...SLICE, id: 'NEWS-FR-09' }] };
        const local = testing('TS-21', 'evidence').evaluate(context(host, slices, false)).detail;
        assert.match(local, /slice NEWS-FR-01: red run RUN-001 is not a failing run/);
        const ci = testing('TS-21', 'evidence').evaluate(context(host, slices, true)).detail;
        assert.doesNotMatch(ci, /red run/);
        assert.match(ci, /slice NEWS-FR-09 is not a requirement in any requirements doc/, 'the committed part is still checked');
    });
});
