import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RequirementsDocument } from '../../src/domain/RequirementsDocument.ts';
import { requirementsDoc } from '../support/requirementsDoc.ts';

describe('OP-V6 — a requirements doc is read in its template’s shape', () => {
    // VAL-FR-01-UNIT-TST-06
    it('VAL-FR-01-UNIT-TST-06: header, requirements with their fields and lines, decisions and ledger are read', () => {
        const doc = RequirementsDocument.parse(requirementsDoc());
        assert.deepEqual(doc.shapeProblems(), []);
        assert.equal(doc.featureCode, 'NEWS');
        assert.equal(doc.owner, 'Ana (editor-in-chief)');
        assert.deepEqual(doc.requirements.map((requirement) => [requirement.id, requirement.kind, requirement.section, requirement.line]), [
            ['NEWS-BR-01', 'BR', 1, 16], ['NEWS-FR-01', 'FR', 2, 26],
        ]);
        const br = doc.requirements[0];
        assert.equal(br?.fields.get('Acceptance'), "a draft article never appears in any reader's feed.");
        assert.equal(br?.prose, 'A reader trusts the feed because drafts never leak into it.');
        assert.deepEqual(br?.testIds, ['NEWS-BR-01-E2E-TST-01']);
        assert.deepEqual(doc.decisionIds, ['NEWS-DEC-01']);
        assert.deepEqual(doc.ledger.columns, ['Requirement', 'R1 Value', 'R2 Feasibility', 'R3 Adversarial', 'State']);
        assert.deepEqual(doc.ledger.rows.map((row) => row.requirement), ['NEWS-BR-01', 'NEWS-FR-01']);
    });

    // VAL-FR-01-UNIT-TST-06 (not in shape → it can't proceed)
    it('VAL-FR-01-UNIT-TST-06: a missing header field or section is a shape problem', () => {
        const broken = requirementsDoc().replace('- **Status:** draft\n', '').replace('## 5. Re-validation ledger', '## Ledger');
        assert.deepEqual(RequirementsDocument.parse(broken).shapeProblems(), ['header field "Status" missing', 'section "## 5." missing']);
    });
});
