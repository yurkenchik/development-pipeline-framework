import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { ResolveViolation } from '../../src/application/ResolveViolation.ts';
import { ShowStatus } from '../../src/application/ShowStatus.ts';
import { WatchShellCommand } from '../../src/application/WatchShellCommand.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FakeWorkingTree } from '../support/FakeWorkingTree.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemorySnapshotStore } from '../support/InMemorySnapshotStore.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('HK-FR-04 / HK-FR-05 — watching a Bash command', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let tree: FakeWorkingTree;
    let snapshots: InMemorySnapshotStore;
    let clock: FixedClock;
    let watch: WatchShellCommand;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        tree = new FakeWorkingTree();
        snapshots = new InMemorySnapshotStore();
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        watch = new WatchShellCommand(store, git, model, new FixedProfileSource(), tree, snapshots, clock);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    });

    function run(command: string, change: () => void): ReturnType<WatchShellCommand['after']> {
        assert.equal(watch.before('toolu_1', command), null);
        change();
        return watch.after('toolu_1', command);
    }

    // HK-FR-04-UNIT-TST-01 (refused before it runs, nothing recorded)
    it('HK-FR-04-UNIT-TST-01: a human-only command is refused before it runs, with what the human should type', () => {
        const refusal = watch.before('toolu_1', 'pipeline escape --to requirements --reason "gap"');
        assert.match(refusal ?? '', /escape.*human/i);
        assert.match(refusal ?? '', /own terminal/);
        assert.equal(snapshots.saved.size, 0);
    });

    // HK-FR-05-UNIT-TST-01
    it('HK-FR-05-UNIT-TST-01: an allowed change passes; a refused change becomes VIO-NNN in the run', () => {
        tree.files = { 'docs/news-feed/REQUIREMENTS.md': 'a' };
        const fine = run('echo more >> docs/news-feed/REQUIREMENTS.md', () => {
            tree.files = { 'docs/news-feed/REQUIREMENTS.md': 'b' };
        });
        assert.deepEqual(fine.refused, []);
        assert.deepEqual(fine.violations, []);

        const bad = run('echo "class A {}" > src/main/A.java && rm build.gradle', () => {
            tree.files = { 'docs/news-feed/REQUIREMENTS.md': 'b', 'src/main/A.java': 'x', 'build.gradle': 'missing' };
        });
        assert.deepEqual(bad.refused.map((decision) => decision.path), ['build.gradle', 'src/main/A.java']);
        assert.deepEqual(bad.violations.map((violation) => violation.id), ['VIO-001', 'VIO-002']);
        const stored = store.load('feature/news-feed')?.violations ?? [];
        assert.deepEqual(stored.map((violation) => [violation.id, violation.path, violation.room, violation.status]), [
            ['VIO-001', 'build.gradle', 'requirements', 'open'],
            ['VIO-002', 'src/main/A.java', 'requirements', 'open'],
        ]);
        assert.equal(stored[0]?.command, 'echo "class A {}" > src/main/A.java && rm build.gradle');
        assert.match(store.load('feature/news-feed')?.history.at(-1)?.event ?? '', /violation/);
    });

    // HK-FR-05-UNIT-TST-02
    it('HK-FR-05-UNIT-TST-02: an engine-only command may change engine-owned files; anything else may not', () => {
        tree.files = { '.pipeline/state/feature--news-feed.json': '1' };
        const engine = run('pipeline advance', () => {
            tree.files = { '.pipeline/state/feature--news-feed.json': '2', '.pipeline/runs/feature--news-feed/x.txt': 'r' };
        });
        assert.deepEqual(engine.refused, []);
        const forged = run('pipeline status && echo {} > .pipeline/state/feature--news-feed.json', () => {
            tree.files = { '.pipeline/state/feature--news-feed.json': '3', '.pipeline/runs/feature--news-feed/x.txt': 'r' };
        });
        assert.deepEqual(forged.refused.map((decision) => decision.path), ['.pipeline/state/feature--news-feed.json']);
    });

    // HK-FR-05-UNIT-TST-02 (no snapshot → can't be checked → reported, never silently passed)
    it('HK-FR-05-UNIT-TST-02: a command whose before-snapshot is missing is reported as unchecked', () => {
        const result = watch.after('toolu_unknown', 'echo hi');
        assert.equal(result.unchecked, true);
    });

    // HK-FR-05-UNIT-TST-03
    it('HK-FR-05-UNIT-TST-03: an open violation keeps advance refused until the human resolves it with a reason', () => {
        run('touch build.gradle', () => {
            tree.files = { 'build.gradle': '' };
        });
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        advance.execute();
        const blocked = advance.execute();
        assert.equal(blocked.moved, false);
        assert.match(blocked.outcomes[0]?.summary ?? '', /VIO-001/);
        assert.deepEqual(new ShowStatus(store, git, model).execute().violations, ['VIO-001 build.gradle']);

        const resolve = new ResolveViolation(store, git, model, clock);
        assert.throws(() => resolve.execute('VIO-001', ' '), refusedWith('resolve-needs-reason'));
        assert.throws(() => resolve.execute('VIO-009', 'x'), refusedWith('unknown-violation'));
        const resolved = resolve.execute('VIO-001', 'build.gradle removed again');
        assert.equal(resolved.status, 'resolved');
        assert.throws(() => resolve.execute('VIO-001', 'again'), refusedWith('violation-already-resolved'));
        assert.equal(advance.execute().moved, true);
    });

    // HK-FR-05-UNIT-TST-05
    it('HK-FR-05-UNIT-TST-05: a command that moves HEAD (checkout, merge) is not charged for the files git rewrote to the new HEAD — only for what differs from it', () => {
        tree.files = { '.pipeline/runs/feature--news-feed/r1.txt': 'old', '.pipeline/evidence/feature--news-feed/requirements-compliance/x.md': 'old' };
        const merged = run('git checkout main && git pull && git checkout feature/news-feed && git merge main', () => {
            git.commit('d00d000000000000000000000000000000000000');
            tree.files = { '.pipeline/runs/feature--news-feed/r1.txt': 'new', '.pipeline/evidence/feature--news-feed/requirements-compliance/x.md': 'new',
                'src/main/Feed.ts': 'from main', 'build.gradle': 'written by the agent' };
            tree.atHead = new Set(['.pipeline/runs/feature--news-feed/r1.txt', '.pipeline/evidence/feature--news-feed/requirements-compliance/x.md', 'src/main/Feed.ts']);
        });
        assert.deepEqual(merged.refused.map((decision) => decision.path), ['build.gradle'], 'only the file that is not the new HEAD\'s content');

        const same = run('echo x > src/main/Feed.ts', () => {
            tree.files = { ...tree.files, 'src/main/Feed.ts': 'edited' };
        });
        assert.deepEqual(same.refused.map((decision) => decision.path), ['src/main/Feed.ts'], 'HEAD did not move: matching HEAD excuses nothing');
    });

    // B7-UNIT-TST-01
    it('B7-UNIT-TST-01: a snapshot taken by an older engine (no HEAD in it) counts HEAD as maybe moved — the upgrade merge is not charged for files equal to the new HEAD', () => {
        tree.files = { '.pipeline/framework.lock': 'v0.1.1' };
        assert.equal(watch.before('toolu_1', 'git merge main'), null);
        const old = snapshots.saved.get('toolu_1') ?? {};
        snapshots.saved.set('toolu_1', Object.fromEntries(Object.entries(old).filter(([key]) => key !== '\u0000HEAD')));
        git.commit('e00e000000000000000000000000000000000000');
        tree.files = { '.pipeline/framework.lock': 'v0.2.0', 'build.gradle': 'written by the agent' };
        tree.atHead = new Set(['.pipeline/framework.lock']);
        const merged = watch.after('toolu_1', 'git merge main');
        assert.deepEqual(merged.refused.map((decision) => decision.path), ['build.gradle']);
    });

    // HK-FR-05-UNIT-TST-07
    it('HK-FR-05-UNIT-TST-07: engine state changed by a command that is not a plain engine call is refused with the reason it was not trusted', () => {
        const result = run('pipeline advance | tee log.txt', () => {
            tree.files = { '.pipeline/state/feature--news-feed.json': 'changed' };
        });
        assert.equal(result.refused.length, 1);
        assert.match(result.refused[0]?.reason ?? '', /not read as a plain engine call: 'tee' is neither an engine call nor a read-only filter/);
        const quiet = run('pipeline advance 2>&1 | tail -5', () => {
            tree.files = { '.pipeline/state/feature--news-feed.json': 'changed again' };
        });
        assert.deepEqual(quiet.refused, [], '2>&1 and tail no longer make an engine call untrusted');
    });

    // G3-UNIT-TST-02
    it('G3-UNIT-TST-02: several violations are resolved under one reason, all or none', () => {
        run('touch a b c', () => {
            tree.files = { 'build.gradle': '1', 'settings.gradle': '1', 'gradle.properties': '1' };
        });
        const resolve = new ResolveViolation(store, git, model, clock);
        assert.throws(() => resolve.executeAll(['VIO-001', 'VIO-002', 'VIO-009'], 'checkout noise'), refusedWith('unknown-violation'));
        assert.equal(new ShowStatus(store, git, model).execute().violations.length, 3, 'nothing resolved when one ID is wrong');
        assert.deepEqual(resolve.executeAll(['VIO-001', 'VIO-002', 'VIO-003'], 'checkout noise').map((violation) => violation.status), ['resolved', 'resolved', 'resolved']);
        assert.deepEqual(new ShowStatus(store, git, model).execute().violations, []);
    });

    // HK-FR-05-UNIT-TST-01 (no run: reported, nothing to record in)
    it('HK-FR-05-UNIT-TST-01: with no run, a refused change is reported but there is no run to record it in', () => {
        git.checkout('main');
        const result = run('touch notes.md', () => {
            tree.files = { 'notes.md': '' };
        });
        assert.deepEqual(result.refused.map((decision) => decision.category), ['no-work-branch']);
        assert.deepEqual(result.violations, []);
    });
});
