import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RedBeforeGreenEvaluator } from '../../src/infrastructure/evaluators/RedBeforeGreenEvaluator.ts';
import { GreenWithFullSuiteEvaluator } from '../../src/infrastructure/evaluators/GreenWithFullSuiteEvaluator.ts';
import { FileRunRecordStore } from '../../src/infrastructure/FileRunRecordStore.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { RunRecord } from '../../src/domain/RunRecord.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import type { SliceRecord } from '../../src/domain/SliceRecord.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';

const RECORD = (id: string, at: string, passed: boolean, kind: 'slice' | 'full' = 'slice'): RunRecord => ({
    id, at, branch: 'feature/news-feed', slice: 'NEWS-FR-01', mode: 'blue', kind, command: 'x', exitCode: passed ? 0 : 1, passed, outputTail: '', head: 'abc', sliceTestHash: 'h',
});
const SLICE = (overrides: Partial<SliceRecord>): SliceRecord => ({
    id: 'NEWS-FR-01', startedAt: '2026-12-07T10:00:00.000Z', requirementHash: 'r', redRunId: 'RUN-001', redTestHash: 'h',
    greenRunId: 'RUN-002', fullRunId: 'RUN-003', doneAt: '2026-12-07T10:05:00.000Z', reproImpossible: false, ...overrides,
});

function contextWith(root: string, snapshot: Partial<RunSnapshot>): EvaluationContext {
    const run = { branch: 'feature/news-feed', branchType: 'feature', slice: null, slices: [], ...snapshot } as unknown as RunSnapshot;
    return { hostRoot: root, branchSlug: 'feature--news-feed', run, docsHome: 'docs', full: false, profile: DEFAULT_PROFILE };
}

describe('ENG-FR-16 / ENG-FR-17 — TS-02 and TS-03 read the engine’s run records', () => {
    function hostWithRecords(...records: Array<RunRecord>): string {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-records-'));
        const store = new FileRunRecordStore(root);
        for (const record of records) {
            store.save('feature--news-feed', record);
        }
        return root;
    }

    // ENG-FR-16-UNIT-TST-07
    it('ENG-FR-16-UNIT-TST-07: TS-02 — every finished slice has a failing run recorded before its passing one', () => {
        const ts02 = new RedBeforeGreenEvaluator();
        const good = hostWithRecords(RECORD('RUN-001', '2026-12-07T10:01:00.000Z', false), RECORD('RUN-002', '2026-12-07T10:02:00.000Z', true), RECORD('RUN-003', '2026-12-07T10:03:00.000Z', true, 'full'));
        assert.equal(ts02.evaluate(contextWith(good, { slices: [SLICE({})] })).verdict, 'GatePassed');
        const noRed = ts02.evaluate(contextWith(good, { slices: [SLICE({ redRunId: null })] }));
        assert.equal(noRed.verdict, 'GateFailed');
        assert.match(noRed.detail, /NEWS-FR-01/);
        const missingRecord = hostWithRecords(RECORD('RUN-002', '2026-12-07T10:02:00.000Z', true));
        assert.equal(ts02.evaluate(contextWith(missingRecord, { slices: [SLICE({})] })).verdict, 'GateFailed');
        assert.equal(ts02.evaluate(contextWith(good, { slices: [] })).verdict, 'NeedsConsideration', 'no slices recorded');
    });

    // ENG-FR-17-UNIT-TST-02 (gate side)
    it('ENG-FR-17-UNIT-TST-02: TS-02 on fix/ — the first record is a failing reproduction, or repro-impossible was attested', () => {
        const ts02 = new RedBeforeGreenEvaluator();
        const passingFirst = hostWithRecords(RECORD('RUN-001', '2026-12-07T10:01:00.000Z', true), RECORD('RUN-002', '2026-12-07T10:02:00.000Z', false));
        const fix = { branchType: 'fix', slices: [SLICE({ redRunId: 'RUN-002', greenRunId: null, fullRunId: null, doneAt: null })] } as Partial<RunSnapshot>;
        assert.match(ts02.evaluate(contextWith(passingFirst, fix)).detail, /first run record .* not a failing reproduction/);
        assert.equal(ts02.evaluate(contextWith(passingFirst, { branchType: 'fix', slices: [SLICE({ reproImpossible: true, redRunId: null })] } as Partial<RunSnapshot>)).verdict, 'GatePassed');
    });

    // ENG-FR-16-UNIT-TST-08
    it('ENG-FR-16-UNIT-TST-08: TS-03 — no slice left open, and every slice ended on a passing slice run plus a passing full suite', () => {
        const ts03 = new GreenWithFullSuiteEvaluator();
        const root = hostWithRecords(RECORD('RUN-001', '2026-12-07T10:01:00.000Z', false), RECORD('RUN-002', '2026-12-07T10:02:00.000Z', true), RECORD('RUN-003', '2026-12-07T10:03:00.000Z', true, 'full'));
        assert.equal(ts03.evaluate(contextWith(root, { slices: [SLICE({})] })).verdict, 'GatePassed');
        assert.match(ts03.evaluate(contextWith(root, { slice: 'NEWS-FR-02', slices: [SLICE({})] })).detail, /NEWS-FR-02 is still open/);
        assert.equal(ts03.evaluate(contextWith(root, { slices: [SLICE({ fullRunId: null, doneAt: null })] })).verdict, 'GateFailed');
    });
});
