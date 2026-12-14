import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VersionNotice } from '../../src/domain/VersionNotice.ts';

const RELEASES = [
    { version: '1.0.0', bump: 'initial', summary: 'First.' },
    { version: '2.0.0', bump: 'major', summary: 'Tighter gates.' },
    { version: '1.1.0', bump: 'minor', summary: 'New command.' },
];

describe('DST-FR-17 — the new-version notice (OP-D10)', () => {
    // DST-FR-17-UNIT-TST-01
    it('DST-FR-17-UNIT-TST-01: names the newest release, how many are newer and how many break, then one line per newer release', () => {
        assert.equal(VersionNotice.compose('v1.0.0', RELEASES), [
            "Framework v2.0.0 is available (you're on v1.0.0; 2 newer releases, 1 breaking) — run 'pipeline upgrade latest' on an infra/ branch.",
            '  v1.1.0 · minor — New command.',
            '  v2.0.0 · major — Tighter gates.',
        ].join('\n'));
        assert.equal(VersionNotice.compose('v1.1.0', RELEASES)?.split('\n')[0], "Framework v2.0.0 is available (you're on v1.1.0; 1 newer release, 1 breaking) — run 'pipeline upgrade latest' on an infra/ branch.");
        assert.equal(VersionNotice.compose('v2.0.0', RELEASES), null, 'on the newest: nothing to say');
        assert.equal(VersionNotice.compose('3f2a9c1e0b7d4a6f8e5c2b1a0d9e8f7c6b5a4d3e', RELEASES), null, 'pinned by commit: no order to compare');
        assert.equal(VersionNotice.compose('v1.0.0', []), null);
    });
});
