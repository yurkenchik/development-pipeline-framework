import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DocsImpactTrailer } from '../../src/domain/DocsImpactTrailer.ts';

describe('CI-FR-09 — a code commit declares its documentation impact (OP-C8)', () => {
    // CI-FR-09-UNIT-TST-01
    it('CI-FR-09-UNIT-TST-01: a fragment list or "none — <reason>" is a declaration; anything else is not', () => {
        const trailer = new DocsImpactTrailer();
        assert.equal(trailer.problem('Added paging\n\nDocs-Impact: AS-BUILT.md, REQUIREMENTS.md'), null);
        assert.equal(trailer.problem('Added paging\n\nDocs-Impact: adr/0003-paging.md'), null);
        assert.equal(trailer.problem('Renamed a variable\n\nDocs-Impact: none — internal rename, no behaviour change'), null);
        assert.equal(trailer.problem('Renamed a variable\n\nDocs-Impact: none - internal rename'), null);

        assert.match(trailer.problem('Added paging') ?? '', /no Docs-Impact trailer/);
        assert.match(trailer.problem('Added paging\n\nDocs-Impact: none') ?? '', /none needs a reason/);
        assert.match(trailer.problem('Added paging\n\nDocs-Impact: the docs') ?? '', /not a fragment/);
        assert.match(trailer.problem('Docs-Impact: AS-BUILT.md\n\nAdded paging') ?? '', /no Docs-Impact trailer/, 'a trailer lives in the last paragraph');
    });
});
