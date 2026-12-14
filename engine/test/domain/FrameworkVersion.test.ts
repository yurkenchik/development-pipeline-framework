import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FrameworkVersion } from '../../src/domain/FrameworkVersion.ts';

describe('DST-FR-13 — framework versions are semver, ordered, and bumped by effect (OP-D8)', () => {
    // DST-FR-13-UNIT-TST-01
    it('DST-FR-13-UNIT-TST-01: parses v1.2.3 / 1.2.3 / pre-releases; refuses branches and partial numbers', () => {
        assert.equal(FrameworkVersion.parse('v1.2.3')?.toString(), '1.2.3');
        assert.equal(FrameworkVersion.parse('1.2.3')?.tag(), 'v1.2.3');
        assert.equal(FrameworkVersion.parse('v2.0.0-rc.1')?.toString(), '2.0.0-rc.1');
        assert.equal(FrameworkVersion.parse('v2.0.0-rc.1')?.preRelease, true);
        for (const text of ['main', 'v1.2', '1.2.3.4', 'v01.2.3', 'latest', '']) {
            assert.equal(FrameworkVersion.parse(text), null, text);
        }
    });

    // DST-FR-13-UNIT-TST-02
    it('DST-FR-13-UNIT-TST-02: orders by number, a pre-release before its release, numeric pre-release parts by number', () => {
        const sorted = ['v1.10.0', 'v1.2.0', 'v2.0.0', 'v2.0.0-rc.10', 'v2.0.0-rc.2', 'v1.2.1', 'v0.1.0']
            .map((text) => FrameworkVersion.parse(text) as FrameworkVersion)
            .sort((a, b) => a.compare(b))
            .map((version) => version.toString());
        assert.deepEqual(sorted, ['0.1.0', '1.2.0', '1.2.1', '1.10.0', '2.0.0-rc.2', '2.0.0-rc.10', '2.0.0']);
    });

    // DST-FR-13-UNIT-TST-03
    it('DST-FR-13-UNIT-TST-03: the bump from the last release is major / minor / patch by the first number that grew', () => {
        const v = (text: string): FrameworkVersion => FrameworkVersion.parse(text) as FrameworkVersion;
        assert.equal(v('2.0.0').bumpFrom(v('1.4.2')), 'major');
        assert.equal(v('2.0.0-rc.1').bumpFrom(v('1.4.2')), 'major');
        assert.equal(v('1.5.0').bumpFrom(v('1.4.2')), 'minor');
        assert.equal(v('1.4.3').bumpFrom(v('1.4.2')), 'patch');
        assert.equal(v('1.4.2').bumpFrom(v('1.4.2')), null, 'not higher');
        assert.equal(v('1.3.9').bumpFrom(v('1.4.2')), null, 'lower');
    });
});
