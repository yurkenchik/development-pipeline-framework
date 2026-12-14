import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RequirementsColumns } from '../../src/domain/RequirementsColumns.ts';

const BEFORE = [
    '# News feed — Requirements',
    '',
    '- **Feature Code:** `NF`',
    '- **Status:** draft',
    '- **Last updated at:** 2026-12-01',
    '',
    '### NF-FR-01: Feed is paged',
    'The feed returns pages of 20.',
    '- **Acceptance:** 20 items per page',
    '- **Tests:** `NF-FR-01-UNIT-TST-01`',
    '',
    '## 5. Re-validation ledger',
    '',
    '| Requirement | R1 Value | R2 Feasibility | R3 Adversarial | State |',
    '|-------------|:--------:|:--------------:|:--------------:|-------|',
    '| `NF-FR-01` | ✅ | ✅ | ✅ | Ready |',
    '',
    '## 6. Production-ready gate',
    '',
    '| Axis | Score | ≥95%? |',
    '|------|:-----:|:-----:|',
    '| Requirement→Test | 50% | ❌ |',
    '',
    '**Verdict:** NOT-READY',
    '**Named exceptions (the ≤5%):** none',
].join('\n');

function edit(lines: Record<number, string>): string {
    return BEFORE.split('\n').map((line, index) => lines[index] ?? line).join('\n');
}

describe('CI-FR-05 — in Testing, REQUIREMENTS.md changes only its status and coverage (ROOMS §2 exception)', () => {
    // CI-FR-05-UNIT-TST-02
    it('CI-FR-05-UNIT-TST-02: status lines, Tests lines, the ledger State column and the §6 scores may change; nothing else', () => {
        const columns = new RequirementsColumns();
        const allowed = edit({
            3: '- **Status:** production-ready',
            4: '- **Last updated at:** 2026-12-10',
            9: '- **Tests:** `NF-FR-01-UNIT-TST-01`, `NF-FR-01-INT-TST-01`',
            15: '| `NF-FR-01` | ✅ | ✅ | ✅ | Shipped |',
            21: '| Requirement→Test | 100% | ✅ |',
            23: '**Verdict:** PRODUCTION-READY',
        });
        assert.deepEqual(columns.changesOutsideStatus(BEFORE, allowed), []);

        assert.match(columns.changesOutsideStatus(BEFORE, edit({ 8: '- **Acceptance:** 50 items per page' })).join('\n'), /line 9/);
        assert.match(columns.changesOutsideStatus(BEFORE, edit({ 15: '| `NF-FR-01` | ❌ | ✅ | ✅ | Ready |' })).join('\n'), /line 16/);
        assert.match(columns.changesOutsideStatus(BEFORE, edit({ 21: '| Requirement→Impl | 50% | ❌ |' })).join('\n'), /line 22/);
        assert.match(columns.changesOutsideStatus(BEFORE, `${BEFORE}\n### NF-FR-02: new`).join('\n'), /lines added or removed/);
    });
});
