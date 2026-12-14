import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FrameworkLockFile } from '../../src/domain/FrameworkLock.ts';
import { FrameworkRefRow } from '../../src/domain/FrameworkRefRow.ts';
import { UpgradeNotes } from '../../src/domain/UpgradeNotes.ts';
import { TEMPLATE } from '../support/shimFixture.ts';

const SHA = '3f2a9c1e0b7d4a6f8e5c2b1a0d9e8f7c6b5a4d3e';

describe('DST-FR-09/10 — the text setup and upgrade write', () => {
    // DST-FR-09-UNIT-TST-01
    it('DST-FR-09-UNIT-TST-01: the lock renders and reads back; anything malformed is null', () => {
        const text = FrameworkLockFile.render({ ref: 'v1.2.0', commit: SHA });
        assert.match(text, /^# Written by pipeline setup \/ upgrade — do not edit\.\nref v1\.2\.0\ncommit 3f2a/);
        assert.deepEqual(FrameworkLockFile.parse(text), { ref: 'v1.2.0', commit: SHA });
        assert.equal(FrameworkLockFile.parse('ref v1\ncommit abc\n'), null);
        assert.equal(FrameworkLockFile.parse(''), null);
    });

    // DST-FR-09-UNIT-TST-02
    it('DST-FR-09-UNIT-TST-02: the Framework ref row is replaced in place (template placeholder or old pin), or added to §1 when absent', () => {
        const pinned = FrameworkRefRow.write(TEMPLATE, 'https://x/fw', 'v1.0.0');
        assert.match(pinned, /^\| Framework ref \| `https:\/\/x\/fw` @ `v1\.0\.0` — what CI fetches; written by pipeline setup \/ upgrade \|$/m);
        assert.doesNotMatch(pinned, /\{\{framework/);
        assert.deepEqual(FrameworkRefRow.read(pinned), { repository: 'https://x/fw', ref: 'v1.0.0' });
        const moved = FrameworkRefRow.write(pinned, 'https://x/fw', 'v1.1.0');
        assert.deepEqual(FrameworkRefRow.read(moved), { repository: 'https://x/fw', ref: 'v1.1.0' });
        assert.equal(moved.split('\n').length, pinned.split('\n').length, 'replaced, not added');
        const rowless = TEMPLATE.split('\n').filter((line) => !line.startsWith('| Framework ref')).join('\n');
        const added = FrameworkRefRow.write(rowless, 'https://x/fw', 'v1.0.0');
        assert.match(added, /\|-------\|-------\|\n\| Framework ref \| `https:\/\/x\/fw` @ `v1\.0\.0`/);
        assert.equal(FrameworkRefRow.read(TEMPLATE), null, 'a placeholder is no pin');
        assert.equal(FrameworkRefRow.withoutRow(pinned), FrameworkRefRow.withoutRow(moved), 'the rest of the profile compares equal');
    });

    // DST-FR-16-UNIT-TST-01
    it('DST-FR-16-UNIT-TST-01: the preview shows How to apply and Compatibility of every version passed over, oldest first, and flags a major', () => {
        const notes = (version: string, bump: string): string => `# v${version}\n\n## Summary\n\nS ${version}\n\n## How to apply\n\nApply ${version}.\n\n## Compatibility\n\n**Bump:** ${bump} — ok.\n\n## Provenance\n\nx\n`;
        const preview = UpgradeNotes.preview('1.0.0', '2.0.0', [
            { version: '2.0.0', notes: notes('2.0.0', 'major') },
            { version: '1.1.0', notes: notes('1.1.0', 'minor') },
            { version: '1.0.0', notes: notes('1.0.0', 'initial') },
            { version: '1.2.0-rc.1', notes: notes('1.2.0-rc.1', 'minor') },
            { version: '3.0.0', notes: notes('3.0.0', 'major') },
        ]);
        assert.match(preview.text, /v1\.0\.0 → v2\.0\.0 — 2 versions, 1 major/);
        assert.ok(preview.text.indexOf('v1.1.0') < preview.text.indexOf('v2.0.0 · major'));
        assert.match(preview.text, /### v2\.0\.0 · major\n\nHow to apply: Apply 2\.0\.0\.\nCompatibility: \*\*Bump:\*\* major — ok\./);
        assert.doesNotMatch(preview.text, /1\.2\.0-rc\.1|3\.0\.0|S 1\.0\.0/, 'pre-releases on the way and versions outside the range are left out');
        assert.equal(preview.crossesMajor, true);
        assert.equal(UpgradeNotes.preview('1.0.0', '1.1.0', [{ version: '1.1.0', notes: null }]).text.includes('v1.1.0 · no notes file'), true);
    });
});
