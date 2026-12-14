import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WritePolicy } from '../../src/domain/WritePolicy.ts';
import { GlobPattern } from '../../src/domain/GlobPattern.ts';
import type { HostProfile } from '../../src/domain/HostProfile.ts';
import type { WriteContext } from '../../src/domain/WriteContext.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const PROFILE: HostProfile = {
    docsHome: 'docs/',
    testGlobs: ['src/test/**', '**/*.spec.ts'],
    productionGlobs: ['src/main/**', 'src/**'],
};

const FEATURE = (room: WriteContext['room'], mode: WriteContext['mode'] = null): WriteContext => ({
    branchSlug: 'feature--news-feed',
    branchType: 'feature',
    ladder: ['requirements', 'design', 'architecture', 'testing', 'final'],
    room,
    mode,
    completed: false,
    opened: true,
});

const policy = new WritePolicy(loadRoomModel(), PROFILE);

function allowed(context: WriteContext, path: string): boolean {
    return policy.decide(context, path).allowed;
}

describe('ENG-FR-09 — can-write answers "may this path be written now?" from ROOMS.md §2', () => {
    // ENG-FR-09-UNIT-TST-01
    it('ENG-FR-09-UNIT-TST-01: Requirements writes BUSINESS_ANALYSIS / REQUIREMENTS / CONTEXT — no test, production or other paths', () => {
        const room = FEATURE('requirements');
        assert.ok(allowed(room, 'docs/news-feed/REQUIREMENTS.md'));
        assert.ok(allowed(room, 'docs/news-feed/BUSINESS_ANALYSIS.md'));
        assert.ok(allowed(room, 'docs/news-feed/CONTEXT.md'));
        assert.equal(allowed(room, 'src/main/java/Feed.java'), false);
        assert.equal(allowed(room, 'src/test/java/FeedTest.java'), false);
        assert.equal(allowed(room, 'build.gradle'), false);
        const later = policy.decide(room, 'docs/news-feed/ARCHITECTURE.md');
        assert.equal(later.allowed, false);
        assert.match(later.reason, /Architecture/);
    });

    // ENG-FR-09-UNIT-TST-02
    it('ENG-FR-09-UNIT-TST-02: Design writes core-design / happy-path / adr — earlier fragments are frozen', () => {
        const room = FEATURE('design');
        assert.ok(allowed(room, 'docs/news-feed/core-design.md'));
        assert.ok(allowed(room, 'docs/news-feed/happy-path.md'));
        assert.ok(allowed(room, 'docs/news-feed/adr/0001-feed-store.md'));
        const frozen = policy.decide(room, 'docs/news-feed/REQUIREMENTS.md');
        assert.equal(frozen.allowed, false);
        assert.match(frozen.reason, /frozen.*Escape/i);
        assert.equal(allowed(room, 'docs/news-feed/ARCHITECTURE.md'), false);
        assert.equal(allowed(room, 'src/main/java/Feed.java'), false);
    });

    // ENG-FR-09-UNIT-TST-03
    it('ENG-FR-09-UNIT-TST-03: Architecture writes ARCHITECTURE, adr, the production skeleton and build setup — not tests', () => {
        const room = FEATURE('architecture');
        assert.ok(allowed(room, 'docs/news-feed/ARCHITECTURE.md'));
        assert.ok(allowed(room, 'docs/news-feed/adr/0002-ports.md'));
        const skeleton = policy.decide(room, 'src/main/java/feed/application/port/FeedStore.java');
        assert.equal(skeleton.allowed, true);
        assert.match(skeleton.reason, /skeleton/);
        assert.ok(allowed(room, 'build.gradle'));
        assert.equal(allowed(room, 'src/test/java/FeedTest.java'), false);
        assert.equal(allowed(room, 'docs/news-feed/core-design.md'), false);
    });

    // ENG-FR-09-UNIT-TST-04
    it('ENG-FR-09-UNIT-TST-04: Testing · Blue and Red write test paths only', () => {
        for (const mode of ['blue', 'red'] as const) {
            const room = FEATURE('testing', mode);
            assert.ok(allowed(room, 'src/test/java/FeedTest.java'), mode);
            assert.ok(allowed(room, 'src/feed/feed.spec.ts'), `${mode}: a test glob wins over a production glob`);
            assert.equal(allowed(room, 'src/main/java/Feed.java'), false, mode);
            assert.equal(allowed(room, 'build.gradle'), false, mode);
            assert.equal(allowed(room, 'docs/news-feed/ARCHITECTURE.md'), false, mode);
        }
    });

    // ENG-FR-09-UNIT-TST-05 · ENG-FR-10-UNIT-TST-01
    it('ENG-FR-09-UNIT-TST-05 / ENG-FR-10-UNIT-TST-01: Testing · Green writes production and other paths — a test path is refused', () => {
        const room = FEATURE('testing', 'green');
        assert.ok(allowed(room, 'src/main/java/Feed.java'));
        assert.ok(allowed(room, 'build.gradle'));
        const test = policy.decide(room, 'src/test/java/FeedTest.java');
        assert.equal(test.allowed, false);
        assert.match(test.reason, /back to Blue/);
    });

    // ENG-FR-09-UNIT-TST-06
    it('ENG-FR-09-UNIT-TST-06: Testing · Alignment writes test, production and other paths; Testing keeps its own fragments and REQUIREMENTS status', () => {
        const room = FEATURE('testing', 'alignment');
        assert.ok(allowed(room, 'src/test/java/FeedTest.java'));
        assert.ok(allowed(room, 'src/main/java/Feed.java'));
        assert.ok(allowed(room, 'build.gradle'));
        assert.ok(allowed(FEATURE('testing', 'blue'), 'docs/news-feed/implementation-plan.md'));
        assert.ok(allowed(FEATURE('testing', 'green'), 'docs/news-feed/AS-BUILT.md'));
        const requirements = policy.decide(FEATURE('testing', 'red'), 'docs/news-feed/REQUIREMENTS.md');
        assert.equal(requirements.allowed, true);
        assert.match(requirements.reason, /status and coverage columns only/);
        assert.equal(allowed(room, 'docs/news-feed/core-design.md'), false);
    });

    // ENG-FR-09-UNIT-TST-07
    it('ENG-FR-09-UNIT-TST-07: Final writes nothing but its evidence and the always-writable set', () => {
        const room = FEATURE('final');
        assert.equal(allowed(room, 'src/main/java/Feed.java'), false);
        assert.equal(allowed(room, 'docs/news-feed/AS-BUILT.md'), false);
        assert.ok(allowed(room, '.pipeline/evidence/feature--news-feed/pipeline-rules/notes.md'));
        assert.equal(allowed({ ...room, completed: true }, 'docs/news-feed/DECISIONS.md'), false, 'a completed run writes nothing');
    });

    // ENG-FR-09-UNIT-TST-08
    it('ENG-FR-09-UNIT-TST-08: never-writable paths are refused in every room; always-writable paths pass in every room', () => {
        const rooms = [FEATURE('requirements'), FEATURE('design'), FEATURE('architecture'), FEATURE('testing', 'blue'), FEATURE('testing', 'green'), FEATURE('final')];
        for (const room of rooms) {
            for (const path of [
                '.pipeline/state/feature--news-feed.json',
                '.pipeline/attestations/feature--news-feed/testing/repro-impossible.md',
                '.pipeline/runs/feature--news-feed/2026-12-07-requirements.txt',
                '.pipeline/evidence/feature--news-feed/testing/runs/run-001.json',
            ]) {
                const decision = policy.decide(room, path);
                assert.equal(decision.allowed, false, `${room.room} ${path}`);
                assert.equal(decision.category, 'never-writable');
            }
            for (const path of ['docs/news-feed/DECISIONS.md', 'docs/news-feed/BLOCKERS.md', 'docs/news-feed/README.md', 'pipeline.profile']) {
                assert.ok(allowed(room, path), `${room.room} ${path}`);
            }
        }
    });

    // ENG-FR-09-UNIT-TST-09
    it('ENG-FR-09-UNIT-TST-09: only the current room’s evidence folder is writable', () => {
        const room = FEATURE('requirements');
        assert.ok(allowed(room, '.pipeline/evidence/feature--news-feed/requirements-compliance/open-questions.md'));
        assert.equal(allowed(room, '.pipeline/evidence/feature--news-feed/system-design/notes.md'), false);
        assert.equal(allowed(room, '.pipeline/evidence/fix--other/requirements-compliance/open-questions.md'), false);
    });

    // VAL-FR-05-UNIT-TST-04 (the documentation pass runs after every room, so its evidence is writable in every room)
    it('VAL-FR-05-UNIT-TST-04: the documentation pass’s evidence folder is writable in every room (reconciliation.md)', () => {
        for (const room of ['requirements', 'design', 'architecture', 'testing', 'final'] as const) {
            assert.ok(allowed(FEATURE(room, room === 'testing' ? 'green' : null), '.pipeline/evidence/feature--news-feed/documentation-maintenance/reconciliation.md'), room);
        }
        assert.equal(allowed(FEATURE('testing', 'green'), '.pipeline/evidence/fix--other/documentation-maintenance/reconciliation.md'), false);
    });

    // ENG-FR-09-UNIT-TST-10
    it('ENG-FR-09-UNIT-TST-10: a test/ branch never writes production paths; a fix/ branch’s earlier fragments are frozen', () => {
        const testBranch: WriteContext = { branchSlug: 'test--feed-contract', branchType: 'test', ladder: ['testing', 'final'], room: 'testing', mode: 'green', completed: false, opened: true };
        const production = policy.decide(testBranch, 'src/main/java/Feed.java');
        assert.equal(production.allowed, false);
        assert.match(production.reason, /test\/ branch/);
        const fixBranch: WriteContext = { branchSlug: 'fix--login', branchType: 'fix', ladder: ['testing', 'final'], room: 'testing', mode: 'red', completed: false, opened: true };
        assert.equal(allowed(fixBranch, 'docs/news-feed/ARCHITECTURE.md'), false);
        assert.ok(allowed(fixBranch, 'docs/news-feed/REQUIREMENTS.md'), 'status columns, as in any Testing room');
    });

    // ENG-FR-09-UNIT-TST-11
    it('ENG-FR-09-UNIT-TST-11: paths outside the host are not the engine’s to refuse; unknown docs files are refused', () => {
        const outside = policy.decide(FEATURE('requirements'), '../elsewhere/notes.md');
        assert.equal(outside.allowed, true);
        assert.equal(outside.category, 'outside-host');
        const unknownDoc = policy.decide(FEATURE('requirements'), 'docs/news-feed/brainstorm.md');
        assert.equal(unknownDoc.allowed, false);
        assert.equal(unknownDoc.category, 'other');
    });
});

describe('ENG-FR-09 — glob patterns from pipeline.profile', () => {
    it('ENG-FR-09: ** spans folders, * stays inside one, and a pattern without a slash matches the file name anywhere', () => {
        assert.ok(new GlobPattern('src/test/**').matches('src/test/java/a/FeedTest.java'));
        assert.ok(new GlobPattern('**/*.spec.ts').matches('feed.spec.ts'));
        assert.ok(new GlobPattern('**/*.spec.ts').matches('src/feed/feed.spec.ts'));
        assert.equal(new GlobPattern('src/*.ts').matches('src/feed/feed.ts'), false);
        assert.ok(new GlobPattern('*.spec.ts').matches('src/feed/feed.spec.ts'));
        assert.equal(new GlobPattern('src/main/**').matches('src/mainframe/x.java'), false);
    });
});
