import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileRoadmapSink } from '../../src/infrastructure/FileRoadmapSink.ts';
import type { ParkedItem } from '../../src/domain/ParkedItem.ts';

const ITEM: ParkedItem = {
    id: 'PARK-002', raisedIn: 'requirements', belongsTo: 'roadmap', item: 'mobile app', raisedBy: 'agent',
    date: '2026-12-07T10:00:00.000Z', status: 'roadmap', resolution: 'moved to ROADMAP.md', resolvedOn: '2026-12-08T10:00:00.000Z',
};

describe('ENG-FR-08 — leftovers are appended to ROADMAP.md, never overwritten', () => {
    // ENG-FR-08-UNIT-TST-03
    it('ENG-FR-08-UNIT-TST-03: creates ROADMAP.md when missing and appends to an existing one', () => {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-roadmap-'));
        new FileRoadmapSink(root).append('feature/news-feed', [ITEM]);
        const created = readFileSync(join(root, 'ROADMAP.md'), 'utf8');
        assert.match(created, /^# Roadmap/);
        assert.match(created, /## Parked from `feature\/news-feed` · 2026-12-08/);
        assert.match(created, /\| PARK-002 \| Requirements → roadmap \| mobile app \| agent \| 2026-12-07 \|/);

        writeFileSync(join(root, 'ROADMAP.md'), '# Roadmap\n\nHand-written vision stays.\n');
        new FileRoadmapSink(root).append('feature/news-feed', [ITEM]);
        const appended = readFileSync(join(root, 'ROADMAP.md'), 'utf8');
        assert.match(appended, /Hand-written vision stays\./);
        assert.match(appended, /PARK-002/);
    });
});
