import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { FileRoomBriefSource } from '../../src/infrastructure/FileRoomBriefSource.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const FRAMEWORK_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

describe('HK-FR-07 — the brief is read from the room brief file', () => {
    const briefs = new FileRoomBriefSource(FRAMEWORK_ROOT, loadRoomModel());

    // HK-FR-07-UNIT-TST-01 (real briefs)
    it('HK-FR-07-UNIT-TST-01: purpose and the Belongs here / Belongs elsewhere section come from the real brief', () => {
        const requirements = briefs.read('requirements');
        assert.match(requirements?.purpose ?? '', /^Settle \*what\* the product must do/);
        assert.match(requirements?.belongs[0] ?? '', /^\| Belongs here \| Belongs elsewhere/);
        assert.ok(requirements?.belongs.some((line) => line.includes('Redis')));
        assert.ok(requirements?.belongs.every((line) => !line.startsWith('## ')), 'stops at the next section');
        for (const room of ['design', 'architecture', 'testing'] as const) {
            assert.ok((briefs.read(room)?.belongs.length ?? 0) > 2, room);
        }
    });

    // HK-FR-07-UNIT-TST-01 (a pass has no brief)
    it('HK-FR-07-UNIT-TST-01: a pass has no brief', () => {
        assert.equal(briefs.read('final'), null);
    });
});
