import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { CheckHistory } from '../../src/application/CheckHistory.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import type { CiCheck } from '../../src/domain/CiCheck.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { FakeBranchHistory } from '../support/FakeBranchHistory.ts';
import { MemoryPassedCommits, ScriptedCommitSuite, StaticHumanRecords } from '../support/CiDoubles.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { DEFAULT_PROFILE, FixedProfileSource } from '../support/FixedProfileSource.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BRANCH = 'feature/news-feed';
const REQ = 'docs/news-feed/REQUIREMENTS.md';
const REQ_DRAFT = '- **Status:** draft\n### NF-FR-01: Paged\n- **Acceptance:** 20 a page';
const REQ_DONE = '- **Status:** shipped\n### NF-FR-01: Paged\n- **Acceptance:** 20 a page';

function named(checks: ReadonlyArray<CiCheck>, name: string): CiCheck {
    const found = checks.find((check) => check.name === name);
    assert.ok(found !== undefined, `${name} is reported`);
    return found;
}

describe('CI-FR-05..10 — the history checks only CI can make', () => {
    const model = loadRoomModel();
    let branch: FakeBranchHistory;
    let suite: ScriptedCommitSuite;
    let cache: MemoryPassedCommits;
    let run: RunSnapshot;
    let check: (snapshot?: RunSnapshot) => ReadonlyArray<CiCheck>;

    // The engine walks the run; each room's work is committed before its move (CI-FR-14), so the marks fall between commits.
    function walk(commits: Array<{ sha: string; paths: Array<string>; files?: Record<string, string>; message?: string }>, movesAfter: Record<string, number>): RunSnapshot {
        const store = new InMemoryStateStore();
        const git = new FixedGitRepository(BRANCH);
        const clock = new FixedClock('2026-12-10T10:00:00.000Z');
        git.commit(branch.base);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        for (const commit of commits) {
            branch.add({ sha: commit.sha, paths: commit.paths, ...(commit.message === undefined ? {} : { message: commit.message }) }, commit.files ?? {});
            git.commit(commit.sha);
            for (let move = 0; move < (movesAfter[commit.sha] ?? 0); move += 1) {
                advance.execute();
            }
        }
        return store.load(BRANCH) as RunSnapshot;
    }

    const CLEAN = [
        { sha: 'c1', paths: [REQ], files: { [REQ]: REQ_DRAFT } },
        { sha: 'c2', paths: ['docs/news-feed/system-design.md'] },
        { sha: 'c3', paths: ['docs/news-feed/ARCHITECTURE.md', 'src/main/Feed.ts'] },
        { sha: 'c4', paths: ['src/test/Feed.test.ts'], message: 'Wrote the wrappers\n\nDocs-Impact: none — tests only' },
        { sha: 'c5', paths: ['src/main/Feed.ts', REQ], files: { [REQ]: REQ_DONE }, message: 'Paged the feed\n\nDocs-Impact: REQUIREMENTS.md' },
        { sha: 'c6', paths: ['.pipeline/state/feature--news-feed.json'] },
    ];
    const MOVES = { c1: 1, c2: 1, c3: 1, c5: 2 };

    beforeEach(() => {
        branch = new FakeBranchHistory('b0');
        suite = new ScriptedCommitSuite();
        cache = new MemoryPassedCommits();
        check = (snapshot = run) => new CheckHistory(model, branch, suite, cache, new StaticHumanRecords(['requirements-compliance RC-04 as passed: checked by hand'], ['system-design SD-02 approved: docs/news-feed/system-design.md']))
            .execute(snapshot, DEFAULT_PROFILE);
    });

    // CI-FR-05-UNIT-TST-04
    it('CI-FR-05-UNIT-TST-04: a branch walked room by room passes every history check', () => {
        run = walk(CLEAN, MOVES);
        assert.equal(run.completed, true);
        const checks = check();
        assert.deepEqual(checks.map((item) => item.name), ['History replay', 'Commit rooms', 'Test before production', 'Docs-Impact', 'Every commit green', 'Human records']);
        assert.deepEqual(checks.filter((item) => item.verdict !== 'GatePassed').map((item) => `${item.name}: ${item.summary}`), []);
    });

    // CI-FR-05-UNIT-TST-05
    it('CI-FR-05-UNIT-TST-05: code committed in Design, a REQUIREMENTS.md rewrite in Testing, and a rebased mark fail Commit rooms', () => {
        const late = CLEAN.map((commit) => commit.sha === 'c2' ? { ...commit, paths: [...commit.paths, 'src/main/Cache.ts'] } : commit);
        run = walk(late, MOVES);
        assert.match(named(check(), 'Commit rooms').summary, /c2: src\/main\/Cache\.ts — a production path, refused in Design/);

        branch = new FakeBranchHistory('b0');
        const rewrite = CLEAN.map((commit) => commit.sha === 'c5' ? { ...commit, files: { [REQ]: '- **Status:** shipped\n### NF-FR-01: Paged\n- **Acceptance:** 50 a page' } } : commit);
        run = walk(rewrite, MOVES);
        assert.match(named(check(), 'Commit rooms').summary, /c5: docs\/news-feed\/REQUIREMENTS\.md line 3: .* only status and coverage change/);

        branch = new FakeBranchHistory('b0');
        run = walk(CLEAN, MOVES);
        const rebased = { ...run, history: run.history.map((entry) => entry.event === 'advance' && entry.head === 'c2' ? { ...entry, head: 'e9e9e9e' } : entry) };
        assert.match(named(check(rebased), 'Commit rooms').summary, /advance into Architecture was recorded at e9e9e9e, which is not on this branch/);

        branch.ancestorOfBase('e9e9e9e');
        const merged = { ...run, history: run.history.map((entry) => entry.event === 'init' ? { ...entry, head: 'e9e9e9e' } : entry) };
        assert.equal(named(check(merged), 'Commit rooms').verdict, 'GatePassed', 'a mark below an updated base (main merged in) sits at the base');
    });

    // CI-FR-06-UNIT-TST-01
    it('CI-FR-06-UNIT-TST-01: in Testing, production changes come after a test commit; on fix/ an attested repro-impossible waives it', () => {
        const codeFirst = CLEAN.map((commit) => commit.sha === 'c4' ? { ...commit, paths: ['src/main/Feed.ts'] } : commit);
        run = walk(codeFirst, MOVES);
        assert.match(named(check(), 'Test before production').summary, /c4: production changed in Testing before any test commit/);
        const attested = { ...run, slices: [{ id: 'NF-FR-01', startedAt: 't', requirementHash: null, redRunId: null, redTestHash: null, greenRunId: null, fullRunId: null, doneAt: 't2', reproImpossible: true }] };
        assert.equal(named(check(attested), 'Test before production').verdict, 'GatePassed', 'repro-impossible.md attested by the human');
    });

    // CI-FR-07-UNIT-TST-01
    it('CI-FR-07-UNIT-TST-01: the full suite runs on every commit not already passed with the same command; a red commit is named', () => {
        run = walk(CLEAN, MOVES);
        cache.add('c1', 'run-all');
        suite.fail('c3');
        const green = named(check(), 'Every commit green');
        assert.equal(green.verdict, 'GateFailed');
        assert.match(green.summary, /c3 failed `run-all`: 1 failing/);
        assert.deepEqual(suite.ran, ['c2', 'c3', 'c4', 'c5', 'c6'], 'c1 passed before with the same command');
        assert.ok(cache.has('c2', 'run-all') && !cache.has('c3', 'run-all'), 'only passes are cached');

        const noCommand = new CheckHistory(model, branch, suite, cache, new StaticHumanRecords()).execute(run, { ...DEFAULT_PROFILE, fullSuiteCommand: null });
        assert.match(named(noCommand, 'Every commit green').summary, /no Full-suite command in pipeline\.profile/);
    });

    // CI-FR-07-UNIT-TST-03 (B12)
    it('CI-FR-07-UNIT-TST-03: a red commit that touches no production path passes once a later commit is green; production and the last commit must be green', () => {
        const withBuild = [...CLEAN.slice(0, 4), { sha: 'c4b', paths: ['build.gradle'] }, ...CLEAN.slice(4)];
        run = walk(withBuild, MOVES);
        suite.fail('c4');
        suite.fail('c4b');
        const testFirst = named(check(), 'Every commit green');
        assert.equal(testFirst.verdict, 'GatePassed');
        assert.match(testFirst.summary, /red before their code, green later: c4, c4b/);
        assert.ok(!cache.has('c4', 'run-all'), 'a red commit is never cached as green');

        cache = new MemoryPassedCommits();
        suite.fail('c5');
        const production = named(check(), 'Every commit green');
        assert.equal(production.verdict, 'GateFailed');
        assert.match(production.summary, /^c5 failed `run-all`: 1 failing/, 'only the production commit is at fault');

        branch = new FakeBranchHistory('b0');
        suite = new ScriptedCommitSuite();
        cache = new MemoryPassedCommits();
        run = walk(CLEAN, MOVES);
        suite.fail('c4');
        suite.fail('c6');
        const last = named(check(), 'Every commit green');
        assert.equal(last.verdict, 'GateFailed');
        assert.match(last.summary, /^c6 failed `run-all`/, 'c4 was made green by c5; nothing comes after c6');
    });

    // CI-FR-07-UNIT-TST-04 (B12)
    it('CI-FR-07-UNIT-TST-04: a test file under the production globs is not production', () => {
        const beside = CLEAN.map((commit) => commit.sha === 'c4' ? { ...commit, paths: ['src/main/Feed.test.ts'] } : commit);
        run = walk(beside, MOVES);
        suite.fail('c4');
        const profile = { ...DEFAULT_PROFILE, testGlobs: ['**/*.test.ts'] };
        const checks = new CheckHistory(model, branch, suite, cache, new StaticHumanRecords()).execute(run, profile);
        assert.equal(named(checks, 'Every commit green').verdict, 'GatePassed');
    });

    // CI-FR-09-UNIT-TST-02
    it('CI-FR-09-UNIT-TST-02: a commit touching test or production paths without a Docs-Impact trailer fails; docs-only commits need none', () => {
        const bare = CLEAN.map((commit) => commit.sha === 'c3' ? { ...commit, message: 'Skeleton' } : commit.sha === 'c2' ? { ...commit, message: 'Design' } : commit);
        run = walk(bare, MOVES);
        const docs = named(check(), 'Docs-Impact');
        assert.equal(docs.verdict, 'GateFailed');
        assert.match(docs.summary, /c3: no Docs-Impact trailer/);
        assert.doesNotMatch(docs.summary, /c2/);
    });

    // CI-FR-10-UNIT-TST-01
    it('CI-FR-10-UNIT-TST-01: human records are listed for the reviewer and never fail the check', () => {
        const withAttestation = [...CLEAN.slice(0, 5), { sha: 'c6', paths: ['.pipeline/attestations/feature--news-feed/architecture/approval.md', 'pipeline.profile'] }];
        run = walk(withAttestation, MOVES);
        const human = named(check({ ...run, escapes: [{ id: 'ESC-001', date: 't', from: 'architecture', to: 'design', reason: 'port missing', trigger: null, modeAtEscape: null, returnedOn: 't2' }] }), 'Human records');
        assert.equal(human.verdict, 'GatePassed');
        assert.match(human.summary, /ESC-001 Architecture → Design: port missing/);
        assert.match(human.summary, /RC-04 as passed: checked by hand/);
        assert.match(human.summary, /SD-02 approved: docs\/news-feed\/system-design\.md/);
        assert.match(human.summary, /\.pipeline\/attestations\/feature--news-feed\/architecture\/approval\.md/);
        assert.match(human.summary, /pipeline\.profile/);
    });
});
