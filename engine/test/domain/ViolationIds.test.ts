import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { ViolationIds } from '../../src/domain/ViolationIds.ts';

describe('G3 — one human resolution may cover several violations', () => {
    // G3-UNIT-TST-01
    it('G3-UNIT-TST-01: single IDs, ranges (with or without the second prefix) and comma lists expand in order, each once', () => {
        assert.deepEqual(ViolationIds.expand(['VIO-036..VIO-039']), ['VIO-036', 'VIO-037', 'VIO-038', 'VIO-039']);
        assert.deepEqual(ViolationIds.expand(['VIO-098..101', 'VIO-099,VIO-120']), ['VIO-098', 'VIO-099', 'VIO-100', 'VIO-101', 'VIO-120']);
        assert.equal(ViolationIds.isList(['VIO-001', 'VIO-002..VIO-004']), true);
        assert.equal(ViolationIds.isList(['RC-08']), false, 'a constraint ID is resolved one at a time');
        for (const bad of ['VIO-010..VIO-002', 'VIO-001..VIO-2000']) {
            assert.throws(() => ViolationIds.expand([bad]), (error: unknown) => error instanceof PipelineRefusal && error.code === 'bad-violation-range', bad);
        }
    });
});
