import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileStateStore } from '../../src/infrastructure/FileStateStore.ts';
import { PipelineRun } from '../../src/domain/PipelineRun.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const NOW = '2026-12-07T10:00:00.000Z';

describe('ENG-FR-02 — one state file per branch, written by the engine only', () => {
    let root: string;
    let store: FileStateStore;

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'pipeline-state-'));
        store = new FileStateStore(root);
    });

    // ENG-FR-02-UNIT-TST-01
    it('ENG-FR-02-UNIT-TST-01: a saved run loads back unchanged, at .pipeline/state/<branch-slug>.json', () => {
        const snapshot = PipelineRun.start('feature/news-feed', loadRoomModel(), NOW, null).snapshot();
        store.save(snapshot);
        assert.deepEqual(store.load('feature/news-feed'), snapshot);
        assert.deepEqual(readdirSync(join(root, '.pipeline', 'state')), ['feature--news-feed.json']);
        assert.equal(store.load('feature/other'), null);
    });

    // ENG-FR-02-UNIT-TST-02
    it('ENG-FR-02-UNIT-TST-02: a failed write leaves the previous file intact and no temp file behind', () => {
        const snapshot = PipelineRun.start('feature/news-feed', loadRoomModel(), NOW, null).snapshot();
        store.save(snapshot);
        const before = readFileSync(join(root, '.pipeline', 'state', 'feature--news-feed.json'), 'utf8');

        const unserialisable = { ...snapshot, history: [] as Array<unknown> };
        const loop: Record<string, unknown> = {};
        loop['self'] = loop;
        unserialisable.history.push(loop);
        assert.throws(() => store.save(unserialisable as never));

        assert.equal(readFileSync(join(root, '.pipeline', 'state', 'feature--news-feed.json'), 'utf8'), before);
        assert.deepEqual(readdirSync(join(root, '.pipeline', 'state')), ['feature--news-feed.json']);
    });

    // ENG-FR-02-UNIT-TST-03
    it('ENG-FR-02-UNIT-TST-03: a state file with an unknown schema version is refused, not guessed', () => {
        mkdirSync(join(root, '.pipeline', 'state'), { recursive: true });
        writeFileSync(join(root, '.pipeline', 'state', 'feature--x.json'), JSON.stringify({ schemaVersion: 7, branch: 'feature/x' }));
        assert.throws(() => store.load('feature/x'), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'unknown-state-schema';
        });
    });
});
