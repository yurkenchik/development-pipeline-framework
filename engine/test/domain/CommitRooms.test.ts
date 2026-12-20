import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CommitRooms } from '../../src/domain/CommitRooms.ts';
import type { HostProfile } from '../../src/domain/HostProfile.ts';
import type { RoomMark } from '../../src/domain/RoomMark.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const PROFILE: HostProfile = { docsHome: 'docs', testGlobs: ['src/test/**'], productionGlobs: ['src/main/**'] };
const RUN = { branchSlug: 'feature--news-feed', branchType: 'feature' as const, ladder: ['requirements', 'design', 'architecture', 'testing', 'final'] as const };

// Marks as resolved against the branch's commit list: the move happened after commit `position` (-1 = at the base).
const MARKS: ReadonlyArray<RoomMark> = [
    { event: 'init', position: -1, room: 'requirements' },
    { event: 'open', position: 0, room: 'requirements' },
    { event: 'advance', position: 1, room: 'design' },
    { event: 'advance', position: 2, room: 'architecture' },
    { event: 'advance', position: 3, room: 'testing' },
    { event: 'advance', position: 5, room: 'final' },
    { event: 'complete', position: 5, room: 'final' },
];

describe('CI-FR-05 — each commit stays inside the room that was open when it was made', () => {
    const rooms = new CommitRooms(loadRoomModel(), PROFILE, { ...RUN, ladder: [...RUN.ladder] });

    // CI-FR-05-UNIT-TST-01
    it('CI-FR-05-UNIT-TST-01: every path is asked of the room its commit falls in; .pipeline/ and the hook settings are not the room\'s', () => {
        const commits = [
            { sha: 'p0', paths: ['pipeline.profile', '.claude/settings.json'] },
            { sha: 'r1', paths: ['docs/news-feed/REQUIREMENTS.md', '.pipeline/state/feature--news-feed.json'] },
            { sha: 'd2', paths: ['docs/news-feed/system-design.md'] },
            { sha: 'a3', paths: ['docs/news-feed/ARCHITECTURE.md', 'src/main/Feed.ts'] },
            { sha: 't4', paths: ['src/test/Feed.test.ts'] },
            { sha: 't5', paths: ['src/main/Feed.ts', 'docs/news-feed/AS-BUILT.md'] },
            { sha: 'f6', paths: ['.pipeline/state/feature--news-feed.json'] },
        ];
        assert.deepEqual(rooms.problems(commits, MARKS), []);

        const late = [...commits.slice(0, 2), { sha: 'd2', paths: ['docs/news-feed/system-design.md', 'src/main/Feed.ts'] }, ...commits.slice(3)];
        assert.match(rooms.problems(late, MARKS).join('\n'), /d2: src\/main\/Feed\.ts — a production path, refused in Design/);

        const early = [{ sha: 'p0', paths: ['pipeline.profile', 'docs/news-feed/REQUIREMENTS.md'] }, ...commits.slice(1)];
        assert.match(rooms.problems(early, MARKS).join('\n'), /p0: docs\/news-feed\/REQUIREMENTS\.md — before RunStart passed/);

        const after = [...commits, { sha: 'x7', paths: ['src/main/Feed.ts'] }];
        assert.match(rooms.problems(after, MARKS).join('\n'), /x7: src\/main\/Feed\.ts — the run is complete/);
    });

    // ENG-FR-08-UNIT-TST-04
    it('ENG-FR-08-UNIT-TST-04: ROADMAP.md is the engine\'s own — committed at Final or after the run completed, it is not room work; only the root file is', () => {
        const base = [
            { sha: 'p0', paths: ['pipeline.profile'] },
            { sha: 'r1', paths: ['docs/news-feed/REQUIREMENTS.md'] },
            { sha: 'd2', paths: ['docs/news-feed/system-design.md'] },
            { sha: 'a3', paths: ['docs/news-feed/ARCHITECTURE.md'] },
            { sha: 't4', paths: ['src/test/Feed.test.ts'] },
            { sha: 't5', paths: ['src/main/Feed.ts'] },
        ];
        assert.deepEqual(rooms.problems([...base, { sha: 'f6', paths: ['ROADMAP.md', '.pipeline/state/feature--news-feed.json'] }], MARKS), []);
        assert.deepEqual(rooms.problems([...base.slice(0, 2), { sha: 'd2', paths: ['docs/news-feed/system-design.md', 'ROADMAP.md'] }, ...base.slice(3)], MARKS), []);
        assert.match(rooms.problems([...base, { sha: 'x6', paths: ['notes/ROADMAP.md'] }], MARKS).join('\n'), /x6: notes\/ROADMAP\.md — the run is complete; nothing but the engine's own paths/);
    });

    // CI-FR-05-UNIT-TST-03
    it('CI-FR-05-UNIT-TST-03: a mark that is not on the branch (history rewritten) or out of order fails, and nothing is attributed', () => {
        const lost: ReadonlyArray<RoomMark> = [...MARKS.slice(0, 2), { event: 'advance', position: null, room: 'design', head: 'deadbee' }, ...MARKS.slice(3)];
        assert.match(rooms.problems([{ sha: 'p0', paths: [] }], lost).join('\n'), /advance into Design was recorded at deadbee, which is not on this branch/);

        const swapped: ReadonlyArray<RoomMark> = [MARKS[0] as RoomMark, MARKS[1] as RoomMark, { event: 'advance', position: 3, room: 'design' }, { event: 'advance', position: 2, room: 'architecture' }];
        assert.match(rooms.problems([{ sha: 'p0', paths: [] }], swapped).join('\n'), /out of commit order/);
    });
});

describe('DST-FR-08 — committed wiring is not a room\'s to judge', () => {
    // DST-FR-08-UNIT-TST-02
    it('DST-FR-08-UNIT-TST-02: .githooks/ in any commit is reviewed wiring (CODEOWNERS, drift check), not room work', () => {
        const rooms = new CommitRooms(loadRoomModel(), PROFILE, { ...RUN, ladder: [...RUN.ladder] });
        const commits = [
            { sha: 'p0', paths: ['pipeline.profile', '.githooks/pre-commit'] },
            { sha: 'r1', paths: ['docs/news-feed/REQUIREMENTS.md', '.githooks/pre-push'] },
        ];
        assert.deepEqual(rooms.problems(commits, MARKS.slice(0, 2)), []);
    });
});
