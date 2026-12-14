import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RoomModel } from '../../src/domain/RoomModel.ts';
import { PipelineRun } from '../../src/domain/PipelineRun.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { RoomModelFile } from '../../src/infrastructure/RoomModelFile.ts';
import { ROOMS_JSON_PATH, loadRoomModel } from '../support/roomModel.ts';

const ROOMS_MD_PATH = new URL('../../../milestones/07-orchestrator/ROOMS.md', import.meta.url).pathname;
const NOW = '2026-12-07T10:00:00.000Z';

describe('ENG-FR-01 — branch type decides the entry room and the ladder', () => {
    const model = loadRoomModel();

    // ENG-FR-01-UNIT-TST-01
    it('ENG-FR-01-UNIT-TST-01: each work-branch prefix yields its type, entry room and ladder', () => {
        const expected: Array<[string, string, Array<string>, string | null]> = [
            ['feature/news-feed', 'requirements', ['requirements', 'design', 'architecture', 'testing', 'final'], null],
            ['improvement/feed-cache', 'requirements', ['requirements', 'design', 'architecture', 'testing', 'final'], null],
            ['fix/broken-login', 'testing', ['testing', 'final'], 'red'],
            ['test/feed-contract', 'testing', ['testing', 'final'], 'blue'],
            ['analysis/reader-habits', 'requirements', ['requirements', 'design', 'final'], null],
            ['infra/ci-cache', 'architecture', ['architecture', 'final'], null],
        ];
        for (const [branch, entryRoom, ladder, mode] of expected) {
            const run = PipelineRun.start(branch, model, NOW, null);
            assert.equal(run.room, entryRoom, branch);
            assert.deepEqual([...run.ladder], ladder, branch);
            assert.equal(run.mode, mode, branch);
        }
    });

    // ENG-FR-01-UNIT-TST-02
    it('ENG-FR-01-UNIT-TST-02: main, development and unknown prefixes are refused with the allowed list', () => {
        for (const branch of ['main', 'development']) {
            assert.throws(() => model.branchTypeOf(branch), (error: unknown) => {
                return error instanceof PipelineRefusal && error.code === 'protected-branch';
            }, branch);
        }
        assert.throws(() => model.branchTypeOf('bugfix/login'), (error: unknown) => {
            return error instanceof PipelineRefusal
                && error.code === 'unknown-branch-type'
                && error.message.includes('feature/')
                && error.message.includes('analysis/');
        });
        assert.throws(() => model.branchTypeOf('analisis/typo'), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'unknown-branch-type';
        });
    });

    // ENG-FR-01-UNIT-TST-03
    it('ENG-FR-01-UNIT-TST-03: a ladder override needs a reason, a known room set and ends at final', () => {
        assert.throws(() => PipelineRun.start('feature/x', model, NOW, { ladder: ['requirements', 'final'], reason: ' ' }), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'override-needs-reason';
        });
        assert.throws(() => PipelineRun.start('feature/x', model, NOW, { ladder: ['requirements', 'design'], reason: 'docs only' }), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'invalid-ladder';
        });
        const run = PipelineRun.start('feature/x', model, NOW, { ladder: ['requirements', 'final'], reason: 'spike, no code' });
        assert.deepEqual([...run.ladder], ['requirements', 'final']);
        assert.equal(run.snapshot().ladderOverrideReason, 'spike, no code');
    });
});

describe('ENG-FR-03 — the room model is one data file', () => {
    // ENG-FR-03-UNIT-TST-01
    it('ENG-FR-03-UNIT-TST-01: the shipped rooms.json is valid and a broken one is refused', () => {
        const model = new RoomModelFile(ROOMS_JSON_PATH).load();
        assert.deepEqual([...model.roomIds()], ['requirements', 'design', 'architecture', 'testing', 'final']);

        const data = JSON.parse(readFileSync(ROOMS_JSON_PATH, 'utf8')) as Record<string, unknown>;
        const broken = structuredClone(data) as { branchTypes: { fix: { ladder: Array<string> } } };
        broken.branchTypes.fix.ladder = ['testing', 'nowhere', 'final'];
        assert.throws(() => new RoomModel(broken as never), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'invalid-room-model';
        });

        const wrongVersion = { ...data, schemaVersion: 99 };
        assert.throws(() => new RoomModel(wrongVersion as never), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'invalid-room-model';
        });
    });

    // ENG-FR-03-UNIT-TST-02
    it('ENG-FR-03-UNIT-TST-02: every room in ROOMS.md §1 exists in rooms.json under the same title', () => {
        const model = loadRoomModel();
        const roomsMd = readFileSync(ROOMS_MD_PATH, 'utf8');
        const titlesInSpec = [...roomsMd.matchAll(/^\| \d \| room \| \*\*([^*]+)\*\*/gm)].map((match) => match[1]);
        assert.deepEqual(titlesInSpec, ['Requirements', 'Design', 'Architecture', 'Testing']);
        const titlesInModel = model.roomIds().map((room) => model.title(room));
        for (const title of titlesInSpec) {
            assert.ok(titlesInModel.includes(title as string), `${title} missing from rooms.json`);
        }
    });
});
