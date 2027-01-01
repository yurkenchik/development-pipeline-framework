import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { CheckBranch } from '../../src/application/CheckBranch.ts';
import { CheckMessage } from '../../src/application/CheckMessage.ts';
import { CheckStaged } from '../../src/application/CheckStaged.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { FakeStagedChange } from '../support/FakeStagedChange.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { StaticGeneratedFiles } from '../support/StaticGeneratedFiles.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BRANCH = 'feature/news-feed';
const REQ = 'docs/news-feed/REQUIREMENTS.md';

describe('CI-FR-11 — the git hooks give the CI answer early (feedback, never the authority)', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let staged: FakeStagedChange;
    let check: CheckStaged;

    function openIn(moves: number): void {
        const clock = new FixedClock('2026-12-10T10:00:00.000Z');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        for (let move = 0; move < moves; move += 1) {
            advance.execute();
        }
    }

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository(BRANCH);
        staged = new FakeStagedChange();
        check = new CheckStaged(store, git, model, new FixedProfileSource(), staged);
    });

    // CI-FR-11-UNIT-TST-01
    it('CI-FR-11-UNIT-TST-01: pre-commit asks the staged paths of the room the run is in now — the same rules CI applies per commit', () => {
        openIn(1);
        staged.staged = ['docs/news-feed/system-design.md', '.pipeline/state/feature--news-feed.json'];
        assert.deepEqual(check.execute(), []);
        staged.staged = ['src/main/Feed.ts'];
        assert.match(check.execute().join('\n'), /staged: src\/main\/Feed\.ts — a production path, refused in Design/);

        staged.inMerge = true;
        assert.deepEqual(check.execute(), [], 'a merge is checked by CI on its conflict resolutions only');
    });

    // CI-FR-11-UNIT-TST-02
    it('CI-FR-11-UNIT-TST-02: no run yet → the profile only; main / development → not the hook\'s; Testing keeps REQUIREMENTS.md to status and coverage', () => {
        staged.staged = ['pipeline.profile', '.claude/settings.json'];
        assert.deepEqual(check.execute(), []);
        staged.staged = ['docs/news-feed/REQUIREMENTS.md'];
        assert.match(check.execute().join('\n'), /no pipeline run on 'feature\/news-feed' — run 'pipeline init'/);

        git.checkout('main');
        staged.staged = ['src/main/Feed.ts'];
        assert.deepEqual(check.execute(), []);
        git.checkout('spike/x');
        assert.match(check.execute().join('\n'), /no known type/);

        git.checkout(BRANCH);
        openIn(3);
        staged.staged = [REQ];
        staged.head.set(REQ, '- **Status:** draft\n- **Acceptance:** 20 a page');
        staged.index.set(REQ, '- **Status:** shipped\n- **Acceptance:** 20 a page');
        assert.deepEqual(check.execute(), []);
        staged.index.set(REQ, '- **Status:** shipped\n- **Acceptance:** 50 a page');
        assert.match(check.execute().join('\n'), /staged: docs\/news-feed\/REQUIREMENTS\.md line 2/);
    });

    // B10-UNIT-TST-01
    it('B10-UNIT-TST-01: pre-commit on an infra/ branch without a run accepts the wiring CI accepts there, and nothing else', () => {
        const wiring = ['pipeline.profile', '.pipeline/framework.lock', '.pipeline/registry.json', '.pipeline/bin/pipeline', '.claude/settings.json', '.githooks/pre-commit',
            '.claude/skills/cl-pipeline/SKILL.md', '.claude/skills/cl-pipeline/references/new.md', '.claude/skills/cl-pipeline-check/SKILL.md'];
        git.checkout('infra/framework-upgrade');
        staged.staged = wiring;
        assert.deepEqual(check.execute(), []);
        staged.staged = [...wiring, 'src/main/Feed.ts', '.claude/skills/other/SKILL.md'];
        const refused = check.execute();
        assert.match(refused.join('\n'), /no pipeline run on 'infra\/framework-upgrade'/);
        assert.match(refused.join('\n'), /staged: src\/main\/Feed\.ts/);
        assert.match(refused.join('\n'), /staged: \.claude\/skills\/other\/SKILL\.md/);
        assert.doesNotMatch(refused.join('\n'), /cl-pipeline/);

        git.checkout(BRANCH);
        staged.staged = ['.claude/skills/cl-pipeline/SKILL.md'];
        assert.match(check.execute().join('\n'), /staged: \.claude\/skills\/cl-pipeline\/SKILL\.md/, 'other branches are refused as before');
    });

    // CI-FR-11-UNIT-TST-03
    it('CI-FR-11-UNIT-TST-03: commit-msg asks a Docs-Impact trailer of a commit staging test or production paths; git\'s comment lines are not the message', () => {
        const message = new CheckMessage(git, model, new FixedProfileSource(), staged);
        staged.staged = ['src/test/Feed.test.ts'];
        assert.match(message.execute('Wrote wrappers\n') ?? '', /no Docs-Impact trailer/);
        assert.equal(message.execute('Wrote wrappers\n\nDocs-Impact: none — tests only\n# Please enter the commit message\n# On branch feature/news-feed\n'), null);
        assert.equal(message.execute('Wrote wrappers\n\nDocs-Impact: none — tests only\n# ------------------------ >8 ------------------------\ndiff --git a/x b/x\n'), null);

        staged.staged = ['docs/news-feed/system-design.md'];
        assert.equal(message.execute('Design\n'), null, 'docs-only commits declare nothing');
        staged.staged = ['src/main/Feed.ts'];
        staged.inMerge = true;
        assert.equal(message.execute("Merge branch 'main'\n"), null, 'merges keep git\'s message');
        git.checkout('main');
        staged.inMerge = false;
        assert.equal(message.execute('Hotfix\n'), null, 'main is not the hook\'s');
    });

    // CI-FR-11-UNIT-TST-04
    it('CI-FR-11-UNIT-TST-04: pre-push runs ci --in-progress — an unfinished run is not a failure, its history still is', () => {
        openIn(1);
        const gates = new ScriptedGateRunner();
        let historyRan = false;
        const history = { execute: () => { historyRan = true; return [{ name: 'Commit rooms', verdict: 'GatePassed' as const, summary: 'ok' }]; } };
        const branch = new CheckBranch(store, model, gates, new StaticGeneratedFiles([]), history, new FixedProfileSource());

        assert.equal(branch.execute(BRANCH).verdict, 'GateFailed', 'plain ci: not at Final');
        const pushed = branch.execute(BRANCH, true);
        assert.equal(pushed.verdict, 'GatePassed');
        assert.match(pushed.checks[0]?.summary ?? '', /in Design — RunStart and Final are re-checked once the run is at Final/);
        assert.equal(historyRan, true);
        assert.deepEqual(gates.calls, [], 'gates are not re-run mid-run');

        const failing = new CheckBranch(store, model, gates, new StaticGeneratedFiles([]),
            { execute: () => [{ name: 'Commit rooms', verdict: 'GateFailed' as const, summary: 'c2: src/main/Feed.ts' }] }, new FixedProfileSource());
        assert.equal(failing.execute(BRANCH, true).verdict, 'GateFailed');
    });
});
