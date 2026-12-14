import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ReleaseRules } from '../../src/domain/ReleaseRules.ts';
import { index, notes } from '../support/releaseLedger.ts';


describe('DST-FR-14 — what a release must have before it is tagged', () => {
    // DST-FR-14-UNIT-TST-01
    it('DST-FR-14-UNIT-TST-01: a well-formed notes file, an index row and a declared bump that matches the numbers pass', () => {
        assert.deepEqual(ReleaseRules.problems({ version: '1.5.0', notes: notes('1.5.0', 'minor'), index: index('1.4.2', '1.5.0'), released: ['v1.4.2', 'v1.4.1'] }), []);
        assert.deepEqual(ReleaseRules.problems({ version: '0.1.0', notes: notes('0.1.0', 'initial'), index: index('0.1.0'), released: [] }), []);
    });

    // DST-FR-14-UNIT-TST-02
    it('DST-FR-14-UNIT-TST-02: each missing piece is named', () => {
        const problems = (input: Partial<Parameters<typeof ReleaseRules.problems>[0]>): Array<string> =>
            ReleaseRules.problems({ version: '1.5.0', notes: notes('1.5.0', 'minor'), index: index('1.5.0'), released: ['v1.4.2'], ...input });
        assert.deepEqual(problems({ version: 'main' }), ["'main' is not a version — use X.Y.Z (or X.Y.Z-rc.N)"]);
        assert.deepEqual(problems({ notes: null }), ['versions/1.5.0.md is missing']);
        assert.deepEqual(problems({ notes: notes('1.5.0', 'minor').replace('## Why\n\nHosts need to know what a version promises.\n', '') }), ["versions/1.5.0.md: section 'Why' is missing — the 7 sections are Summary, What changed, Why, How to apply, Where, Compatibility, Provenance (in that order)"]);
        assert.deepEqual(problems({ notes: notes('1.5.0', 'minor', { 'Where': '' }) }), ["versions/1.5.0.md: section 'Where' is empty"]);
        assert.deepEqual(problems({ notes: notes('1.4.0', 'minor') }), ["versions/1.5.0.md: the title is '# v1.4.0', expected '# v1.5.0'"]);
        assert.deepEqual(problems({ index: index('1.4.2') }), ['versions/README.md has no row for v1.5.0 (`| [v1.5.0](1.5.0.md) | … |`)']);
        assert.deepEqual(problems({ released: ['v1.5.0'] }), ['v1.5.0 is already released — released versions never change']);
        assert.deepEqual(problems({ released: ['v1.6.0', 'v1.4.2'] }), ['v1.5.0 is not higher than v1.6.0, the newest release']);
        assert.deepEqual(problems({ notes: notes('1.5.0', 'patch') }), ['Compatibility declares a patch bump, but v1.4.2 → v1.5.0 is a minor bump — fix the number or the declaration']);
        assert.deepEqual(problems({ notes: notes('1.5.0', 'minor', { 'Compatibility': 'No verdict changes.' }) }), ['versions/1.5.0.md: Compatibility has no `**Bump:** major|minor|patch` line']);
        assert.deepEqual(problems({ version: '0.1.0', notes: notes('0.1.0', 'minor'), index: index('0.1.0'), released: [] }), ['Compatibility declares a minor bump, but v0.1.0 is the first release — declare `**Bump:** initial`']);
    });
});
