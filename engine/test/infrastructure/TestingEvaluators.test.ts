import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';
import type { RunRecord } from '../../src/domain/RunRecord.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { FileRunRecordStore } from '../../src/infrastructure/FileRunRecordStore.ts';
import { TestingEvaluators } from '../../src/infrastructure/evaluators/TestingEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { CODE, CODE_FILE, TEST_FILE, WRAPPERS, tracedHost, writeFile } from '../support/codeTrace.ts';
import { execFileSync } from 'node:child_process';
import { hostRepo } from '../support/hostRepo.ts';
import { REQUIREMENTS_PATH, commit, requirementsDoc, writeDoc } from '../support/requirementsDoc.ts';
import { mergeAndBranch } from '../support/workspaceDocs.ts';

const SLUG = 'feature--news-feed';

function run(shape: Partial<RunSnapshot> = {}): RunSnapshot {
    return { branch: 'feature/news-feed', room: 'testing', ladder: ['requirements', 'design', 'architecture', 'testing', 'final'], gates: [], history: [], slices: [], alignments: [], ...shape } as unknown as RunSnapshot;
}

function check(host: string, id: string, kind: CheckKind, snapshot: RunSnapshot = run(), profile: PipelineProfile = DEFAULT_PROFILE): KindResult {
    const evaluator = new TestingEvaluators().all().find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined, `${id} ${kind} is built`);
    const context: EvaluationContext = { hostRoot: host, branchSlug: SLUG, run: snapshot, docsHome: 'docs', full: false, profile };
    return evaluator.evaluate(context);
}

function record(id: string, passed: boolean, shape: Partial<RunRecord> = {}): RunRecord {
    return { id, at: '2026-12-09T10:00:00.000Z', branch: 'feature/news-feed', slice: 'NEWS-FR-01', mode: 'green', kind: 'slice', command: 'x', exitCode: passed ? 0 : 1, passed, outputTail: '', head: 'abc', sliceTestHash: null, ...shape };
}

describe('VAL-FR-08 — traceability, both ways (TS-01, TS-07, TS-08, TS-10, TS-19)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        tracedHost(host);
    });

    // VAL-FR-08-UNIT-TST-01
    it('VAL-FR-08-UNIT-TST-01: TS-01 — every requirement has a wrapper quoting a derived test ID, committed before the code annotated with it', () => {
        assert.deepEqual(check(host, 'TS-01', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        const codeFirst = hostRepo('feature/news-feed');
        writeDoc(codeFirst, requirementsDoc());
        writeFile(codeFirst, CODE_FILE, CODE);
        commit(codeFirst, 'Implemented first');
        writeFile(codeFirst, TEST_FILE, WRAPPERS.replace('// NEWS-BR-01-E2E-TST-01\n', ''));
        commit(codeFirst, 'Tests after');
        const detail = check(codeFirst, 'TS-01', 'mechanical').detail;
        assert.match(detail, /NEWS-FR-01: src\/main\/feed\.ts annotates it in a commit before its first wrapper/);
        assert.match(detail, /NEWS-BR-01 has no wrapper quoting a derived test ID \(NEWS-BR-01-<LEVEL>-TST-NN\)/);
    });

    // VAL-FR-08-UNIT-TST-02
    it('VAL-FR-08-UNIT-TST-02: TS-07 — each requirement → a test → an annotated code site, except the named exceptions in §6', () => {
        assert.deepEqual(check(host, 'TS-07', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, CODE_FILE, CODE.replace('NEWS-BR-01 · ', ''));
        writeFile(host, TEST_FILE, WRAPPERS.replace('// NEWS-FR-01-UNIT-TST-01', '').replace('// NEWS-FR-01-INT-TST-01', ''));
        const detail = check(host, 'TS-07', 'mechanical').detail;
        assert.match(detail, /NEWS-BR-01 → no annotated code site in the production paths/);
        assert.match(detail, /NEWS-FR-01 → no test quoting a derived test ID/);
        const content = readFileSync(join(host, REQUIREMENTS_PATH), 'utf8');
        writeDoc(host, content.replace('| Axis | Score | ≥95%? |', '**Named exceptions (the ≤5%):** NEWS-BR-01 (Ana, 2027-01-31)\n\n| Axis | Score | ≥95%? |'));
        assert.doesNotMatch(check(host, 'TS-07', 'mechanical').detail, /NEWS-BR-01/);
    });

    // VAL-FR-08-UNIT-TST-03
    it('VAL-FR-08-UNIT-TST-03: TS-08 — an annotated ID no doc defines fails; a requirement edited with no test or code change is flagged', () => {
        assert.deepEqual(check(host, 'TS-08', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, CODE_FILE, `${CODE}// NEWS-FR-07 — caching\n`);
        const orphan = check(host, 'TS-08', 'mechanical');
        assert.equal(orphan.verdict, 'GateFailed');
        assert.match(orphan.detail, /NEWS-FR-07 is annotated in src\/main\/feed\.ts:3 but defined in no requirements doc/);

        const edited = hostRepo('feature/news-feed');
        tracedHost(edited);
        mergeAndBranch(edited, 'improvement/news-feed-2');
        const content = readFileSync(join(edited, REQUIREMENTS_PATH), 'utf8');
        writeDoc(edited, content.replace('under 200 ms at p95', 'under 150 ms at p95'));
        const flagged = check(edited, 'TS-08', 'mechanical', run({ branch: 'improvement/news-feed-2' }));
        assert.equal(flagged.verdict, 'NeedsConsideration');
        assert.match(flagged.detail, /NEWS-FR-01 changed on this branch with no test or code change — a wording fix, or a change still to propagate\?/);
    });

    // VAL-FR-08-UNIT-TST-04
    it('VAL-FR-08-UNIT-TST-04: TS-10 — requirement → test, requirement → code and test → requirement each at 95% or more', () => {
        assert.deepEqual(check(host, 'TS-10', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, TEST_FILE, `${WRAPPERS.replace('// NEWS-BR-01-E2E-TST-01', '')}// NEWS-FR-09-UNIT-TST-01\n`);
        const detail = check(host, 'TS-10', 'mechanical').detail;
        assert.match(detail, /requirement → test 50% \(1 of 2\) < 95%/);
        assert.match(detail, /test → requirement 67% \(2 of 3\) < 95%/);
    });

    // VAL-FR-08-UNIT-TST-05
    it('VAL-FR-08-UNIT-TST-05: TS-19 — IDs are written canonically, verbatim', () => {
        assert.deepEqual(check(host, 'TS-19', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, CODE_FILE, `${CODE}// news-fr-01 and NEWS_FR_1\n`);
        const detail = check(host, 'TS-19', 'mechanical').detail;
        assert.match(detail, /src\/main\/feed\.ts:3 writes news-fr-01; the canonical ID is NEWS-FR-01/);
        assert.match(detail, /src\/main\/feed\.ts:3 writes NEWS_FR_1; the canonical ID is NEWS-FR-01/);
    });
});

describe('B11 — the Testing gate asks about the requirements the run added or reworded', () => {
    const PLANNED = ['### NEWS-FR-02: The feed is paged', 'A page holds 20 articles.', '- **Acceptance:** 20 a page.', '- **Tests:** `NEWS-FR-02-UNIT-TST-01`',
        '- **Re-validation:** R1 ✅ · R2 ✅', '', '## 3. Decisions'].join('\n');

    // main has the whole doc, with a requirement nobody has built yet (no test, no code); the next branch starts there.
    function hostWithPlanned(): string {
        const host = hostRepo('feature/news-feed');
        tracedHost(host);
        writeDoc(host, requirementsDoc().replace('## 3. Decisions', PLANNED));
        commit(host, 'Planned paging');
        mergeAndBranch(host, 'improvement/news-feed-2');
        return host;
    }

    function edit(host: string, from: string, to: string): void {
        const content = readFileSync(join(host, REQUIREMENTS_PATH), 'utf8');
        assert.ok(content.includes(from), from);
        writeDoc(host, content.replace(from, to));
    }

    // B11-UNIT-TST-01
    it('B11-UNIT-TST-01: a changed header, table or Re-validation line in an existing file puts nothing in scope; a reworded or new requirement only itself', () => {
        const host = hostWithPlanned();
        edit(host, '- **Last updated at:** 2026-12-08', '- **Last updated at:** 2027-01-01');
        edit(host, '- **Re-validation:** R1 ✅ · R2 ✅\n\n## 3.', '- **Re-validation:** R1 ✅ · R2 ✅ · R3 ✅\n\n## 3.');
        edit(host, '| in the view | two-way |', '| in the view | one-way |');
        for (const id of ['TS-01', 'TS-07', 'TS-10']) {
            assert.deepEqual(check(host, id, 'mechanical'), { verdict: 'GatePassed', detail: '' }, id);
        }
        assert.doesNotMatch(check(host, 'TS-20', 'evidence').detail, /does not list/);

        edit(host, 'under 200 ms at p95', 'under 150 ms at p95');
        assert.deepEqual(check(host, 'TS-07', 'mechanical'), { verdict: 'GatePassed', detail: '' }, 'the reworded NEWS-FR-01 is built; NEWS-FR-02 still is not asked about');
        edit(host, '20 a page.', '30 a page.');
        const reworded = check(host, 'TS-01', 'mechanical').detail;
        assert.match(reworded, /^NEWS-FR-02 has no wrapper/);
        edit(host, '20 articles', '30 articles');
        edit(host, '## 3. Decisions', '### NEWS-FR-03: The feed is cached\n- **Acceptance:** one query a minute.\n\n## 3. Decisions');
        assert.match(check(host, 'TS-01', 'mechanical').detail, /NEWS-FR-03 has no wrapper/);
    });

    // B11-UNIT-TST-02
    it('B11-UNIT-TST-02: the run\'s slices always count; a file new on the branch counts in full', () => {
        const host = hostWithPlanned();
        edit(host, '- **Last updated at:** 2026-12-08', '- **Last updated at:** 2027-01-01');
        assert.match(check(host, 'TS-01', 'mechanical', run({ slices: [{ id: 'NEWS-FR-02' }] } as never)).detail, /^NEWS-FR-02 has no wrapper/);
        const fresh = hostRepo('feature/news-feed');
        writeDoc(fresh, requirementsDoc());
        commit(fresh, 'Created the requirements');
        assert.match(check(fresh, 'TS-01', 'mechanical').detail, /NEWS-BR-01 has no wrapper[^;]*; NEWS-FR-01 has no wrapper/);
    });

    // B11-UNIT-TST-03
    it('B11-UNIT-TST-03: a finished run answers for what it changed itself, not for what a later branch adds to the same file', () => {
        const host = hostRepo('feature/news-feed');
        const sha = (): string => execFileSync('git', ['rev-parse', 'HEAD'], { cwd: host, encoding: 'utf8' }).trim();
        const start = sha();
        tracedHost(host);
        const range = `${start}..${sha()}`;
        mergeAndBranch(host, 'improvement/news-feed-2');
        edit(host, '## 3. Decisions', PLANNED);
        const evaluator = new TestingEvaluators().all().find((candidate) => candidate.constraintId === 'TS-01');
        const context: EvaluationContext = { hostRoot: host, branchSlug: SLUG, run: run(), docsHome: 'docs', full: false, profile: DEFAULT_PROFILE, base: range };
        assert.deepEqual(evaluator?.evaluate(context), { verdict: 'GatePassed', detail: '' });
    });
});

describe('VAL-FR-09 — suite integrity (TS-04, TS-05, TS-09)', () => {
    let host: string;
    let records: FileRunRecordStore;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        tracedHost(host);
        records = new FileRunRecordStore(host);
    });

    // VAL-FR-09-UNIT-TST-01 (the check)
    it('VAL-FR-09-UNIT-TST-01: TS-04 — an alignment pass starts and ends on green runs, and its coverage set never loses a live requirement or wrapper', () => {
        records.save(SLUG, record('RUN-001', true, { kind: 'full' }));
        records.save(SLUG, record('RUN-002', true, { kind: 'full', mode: 'alignment' }));
        const before = { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-INT-TST-01', 'NEWS-FR-01-UNIT-TST-01'] };
        const clean = run({ alignments: [{ startedAt: 't', fromRunId: 'RUN-001', before, endedAt: 't2', endRunId: 'RUN-002', after: before }] } as never);
        assert.deepEqual(check(host, 'TS-04', 'mechanical', clean), { verdict: 'GatePassed', detail: '' });
        assert.deepEqual(check(host, 'TS-04', 'evidence', clean), { verdict: 'GatePassed', detail: '' });
        const shrunk = run({ alignments: [{ startedAt: 't', fromRunId: null, before, endedAt: 't2', endRunId: 'RUN-009', after: { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-UNIT-TST-01'] } }] } as never);
        assert.match(check(host, 'TS-04', 'mechanical', shrunk).detail, /alignment 1 dropped wrapper NEWS-FR-01-INT-TST-01 while NEWS-FR-01 is live — re-point it, never delete it/);
        const evidence = check(host, 'TS-04', 'evidence', shrunk).detail;
        assert.match(evidence, /alignment 1 did not start from a recorded green run/);
        assert.match(evidence, /alignment 1 ended on RUN-009, which is not a recorded passing full run/);
    });

    // VAL-FR-09-UNIT-TST-02
    it('VAL-FR-09-UNIT-TST-02: TS-05 — no skip / focus markers or commented-out tests without a tracked reason, and the last full run passed', () => {
        records.save(SLUG, record('RUN-001', true, { kind: 'full' }));
        assert.deepEqual(check(host, 'TS-05', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, TEST_FILE, `${WRAPPERS}it.only("focus", () => {});\nit.skip("later", () => {}); // DEBT-01\n// it("old", () => {});\n`);
        records.save(SLUG, record('RUN-002', false, { kind: 'full' }));
        const detail = check(host, 'TS-05', 'mechanical').detail;
        assert.match(detail, /src\/test\/feed\.test\.ts:7 \.only\( without a tracked reason \(DEBT-NN\)/);
        assert.doesNotMatch(detail, /:8 /, 'a skip citing its debt item is tracked');
        assert.match(detail, /src\/test\/feed\.test\.ts:9 a commented-out test/);
        assert.match(detail, /the last full-suite run RUN-002 failed/);
    });

    // VAL-FR-09-UNIT-TST-03
    it('VAL-FR-09-UNIT-TST-03: TS-09 — Requirements passed before the first production change, and no room was left on a failed gate', () => {
        const passed = (at: string): object => ({ gate: 'RequirementsCompliance', room: 'requirements', verdict: 'GatePassed', summary: '', openItems: [], kind: 'gate', at });
        assert.deepEqual(check(host, 'TS-09', 'mechanical', run({ gates: [passed('2000-01-01T00:00:00.000Z')] } as never)), { verdict: 'GatePassed', detail: '' });
        assert.match(check(host, 'TS-09', 'mechanical', run({ gates: [passed('2999-01-01T00:00:00.000Z')] } as never)).detail,
            /the first production change \(.*\) came before ValidationRun::RequirementsCompliance passed/);
        const failedThenAdvanced = run({
            gates: [passed('2000-01-01T00:00:00.000Z'), { gate: 'SystemDesign', room: 'design', verdict: 'GateFailed', summary: '', openItems: [], kind: 'gate', at: '2000-01-02T00:00:00.000Z' }],
            history: [{ at: '2000-01-03T00:00:00.000Z', event: 'advance', detail: 'entered Architecture' }],
        } as never);
        assert.match(check(host, 'TS-09', 'mechanical', failedThenAdvanced).detail, /advanced into Architecture after Design's last gate was GateFailed/);
    });
});

describe('VAL-FR-10 — the Testing gate’s host-tool checks (OP-V1)', () => {
    // VAL-FR-10-UNIT-TST-01
    it('VAL-FR-10-UNIT-TST-01: TS-06, 12, 13, 14, 15, 18, 26, 27, 29, 31 each run their §7 command', () => {
        const host = hostRepo('feature/news-feed');
        const ids = ['TS-06', 'TS-12', 'TS-13', 'TS-14', 'TS-15', 'TS-18', 'TS-26', 'TS-27', 'TS-29', 'TS-31'];
        const profile: PipelineProfile = { ...DEFAULT_PROFILE, checkCommands: [{ constraints: ids.slice(0, 9), command: 'node -e "process.exit(0)"' }, { constraints: ['TS-31'], command: 'node -e "process.exit(4)"' }] };
        for (const id of ids.slice(0, 9)) {
            assert.deepEqual(check(host, id, 'mechanical', run(), profile), { verdict: 'GatePassed', detail: '' }, id);
        }
        assert.match(check(host, 'TS-31', 'mechanical', run(), profile).detail, /exit 4/);
    });
});

describe('VAL-FR-11 — testing evidence (TS-11, TS-20, TS-21, TS-22)', () => {
    let host: string;
    let records: FileRunRecordStore;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        tracedHost(host);
        records = new FileRunRecordStore(host);
    });

    // VAL-FR-11-UNIT-TST-01
    it('VAL-FR-11-UNIT-TST-01: TS-11 — every debt item resolved or owned with a due date; every TODO / FIXME the branch adds cites one', () => {
        assert.deepEqual(check(host, 'TS-11', 'evidence'), { verdict: 'GatePassed', detail: '' });
        writeFile(host, `.pipeline/evidence/${SLUG}/testing/debt.md`, ['| ID | Debt | Owner | Due | Status |', '|----|------|-------|-----|--------|',
            '| DEBT-01 | retry on timeout | Ana | 2027-01-31 | open |', '| DEBT-02 | flaky clock | | | open |', ''].join('\n'));
        writeFile(host, CODE_FILE, `${CODE}// TODO: cache this\n// FIXME DEBT-01 retry\n`);
        const detail = check(host, 'TS-11', 'evidence').detail;
        assert.match(detail, /DEBT-02 is neither resolved nor owned with a due date/);
        assert.match(detail, /src\/main\/feed\.ts:3 TODO cites no debt item \(DEBT-NN\)/);
        assert.doesNotMatch(detail, /:4 /);
    });

    // VAL-FR-11-UNIT-TST-03
    it('VAL-FR-11-UNIT-TST-03: TS-20 — the engine’s coverage map is current and complete, and §6 records the production-ready verdict', () => {
        const path = `.pipeline/evidence/${SLUG}/testing/coverage-map.json`;
        records.save(SLUG, record('RUN-001', true));
        assert.match(check(host, 'TS-20', 'evidence').detail, /coverage-map\.json missing — run 'pipeline test'/);
        writeFile(host, path, JSON.stringify({ computedAt: '2026-12-09T09:00:00.000Z', lastRunId: null, requirements: [{ id: 'NEWS-FR-01', tests: [], code: [] }], uncovered: [], orphans: [] }));
        const detail = check(host, 'TS-20', 'evidence').detail;
        assert.match(detail, /coverage-map\.json predates RUN-001 — run 'pipeline test'/);
        assert.match(detail, /coverage-map\.json does not list NEWS-BR-01/);
        assert.match(detail, /REQUIREMENTS\.md §6 records no production-ready verdict/);
    });

    // VAL-FR-11-UNIT-TST-04
    it('VAL-FR-11-UNIT-TST-04: TS-21 — every slice is a defined requirement, and its red run precedes its green run', () => {
        records.save(SLUG, record('RUN-001', false));
        records.save(SLUG, record('RUN-002', true));
        const slice = { id: 'NEWS-FR-01', startedAt: 't', requirementHash: null, redRunId: 'RUN-001', redTestHash: null, greenRunId: 'RUN-002', fullRunId: 'RUN-002', doneAt: 't2', reproImpossible: false };
        assert.deepEqual(check(host, 'TS-21', 'evidence', run({ slices: [slice] } as never)), { verdict: 'GatePassed', detail: '' });
        const detail = check(host, 'TS-21', 'evidence', run({ slices: [{ ...slice, redRunId: 'RUN-002', greenRunId: 'RUN-001' }, { ...slice, id: 'NEWS-FR-09' }] } as never)).detail;
        assert.match(detail, /slice NEWS-FR-01: red run RUN-002 is not a failing run before green run RUN-001/);
        assert.match(detail, /slice NEWS-FR-09 is not a requirement in any requirements doc/);
    });

    // VAL-FR-11-UNIT-TST-05
    it('VAL-FR-11-UNIT-TST-05: TS-22 — no alignment pass is left open at the gate, and each one recorded both ends', () => {
        const before = { requirements: ['NEWS-FR-01'], wrappers: ['NEWS-FR-01-UNIT-TST-01'] };
        assert.deepEqual(check(host, 'TS-22', 'evidence', run({ alignments: [{ startedAt: 't', fromRunId: 'RUN-001', before, endedAt: 't2', endRunId: 'RUN-002', after: before }] } as never)), { verdict: 'GatePassed', detail: '' });
        assert.match(check(host, 'TS-22', 'evidence', run({ alignments: [{ startedAt: 't', fromRunId: 'RUN-001', before, endedAt: null, endRunId: null, after: null }] } as never)).detail,
            /alignment 1 is still open — end it on a green full run before the gate/);
    });
});

describe('VAL-BR-02 — the V4 checks claim only what they prove', () => {
    // VAL-BR-02-UNIT-TST-01 (V4)
    it('VAL-BR-02-UNIT-TST-01: every Testing constraint part a script can decide is built; what it cannot is named as judgment', () => {
        const built = new TestingEvaluators().all().map((evaluator) => `${evaluator.constraintId}:${evaluator.kind}`);
        assert.deepEqual(built.filter((entry) => !entry.endsWith(':mechanical') || !/TS-(06|12|13|14|15|18|26|27|29|31):/.test(entry)), [
            'TS-01:mechanical', 'TS-04:mechanical', 'TS-04:evidence', 'TS-05:mechanical', 'TS-07:mechanical', 'TS-08:mechanical', 'TS-09:mechanical',
            'TS-10:mechanical', 'TS-11:evidence', 'TS-19:mechanical', 'TS-20:evidence', 'TS-21:evidence', 'TS-22:evidence',
        ]);
        const constraints = readFileSync(new URL('../../../milestones/05-testing/CONSTRAINTS.md', import.meta.url), 'utf8');
        assert.doesNotMatch(constraints, /validator to build/);
        assert.match(constraints, /\*\*\+ judgment\*\* — Blocking-severity and critical requirements at 100%/);
        assert.match(constraints, /_templates\/debt\.template\.md/);
    });
});
