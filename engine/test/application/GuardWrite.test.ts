import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { GuardWrite } from '../../src/application/GuardWrite.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

describe('HK-FR-02 — what the write guard allows when no run is open', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let guard: GuardWrite;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        guard = new GuardWrite(store, git, model, new FixedProfileSource());
    });

    // HK-FR-02-UNIT-TST-01 (work branch, no run)
    it('HK-FR-02-UNIT-TST-01: a work branch with no run writes only pipeline.profile, and is told to init', () => {
        assert.equal(guard.execute('pipeline.profile').allowed, true);
        const code = guard.execute('src/main/java/Feed.java');
        assert.equal(code.allowed, false);
        assert.equal(code.category, 'no-run');
        assert.match(code.reason, /pipeline init/);
        assert.equal(guard.execute('docs/news-feed/REQUIREMENTS.md').allowed, false);
    });

    // HK-FR-02-UNIT-TST-01 (OP-H1 — main, development, unknown prefix)
    it('HK-FR-02-UNIT-TST-01: main, development and unknown prefixes write nothing inside the host', () => {
        for (const branch of ['main', 'development', 'spike/try-redis']) {
            git.checkout(branch);
            for (const path of ['src/main/java/Feed.java', 'pipeline.profile', 'README.md']) {
                const decision = guard.execute(path);
                assert.equal(decision.allowed, false, `${branch} ${path}`);
                assert.equal(decision.category, 'no-work-branch');
                assert.match(decision.reason, /work branch/);
            }
        }
    });

    // HK-FR-02-UNIT-TST-01 (outside the host)
    it('HK-FR-02-UNIT-TST-01: a path outside the host is never the pipeline’s to refuse, on any branch', () => {
        git.checkout('main');
        const outside = guard.execute('../elsewhere/notes.md');
        assert.equal(outside.allowed, true);
        assert.equal(outside.category, 'outside-host');
    });

    // HK-FR-02-UNIT-TST-01 (run exists → the engine's write table decides)
    it('HK-FR-02-UNIT-TST-01: once a run exists, the answer is can-write’s', () => {
        new InitRun(store, git, model, new FixedClock('2026-12-07T10:00:00.000Z'), new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        assert.equal(guard.execute('docs/news-feed/REQUIREMENTS.md').allowed, true);
        const code = guard.execute('src/main/java/Feed.java');
        assert.equal(code.allowed, false);
        assert.equal(code.category, 'production');
    });

    // HK-BR-01-UNIT-TST-01 (the agent can't unhook itself)
    it('HK-BR-01-UNIT-TST-01: once a run exists, .claude/settings.json and settings.local.json are the human’s, in every room', () => {
        new InitRun(store, git, model, new FixedClock('2026-12-08T10:00:00.000Z'), new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        for (const path of ['.claude/settings.json', '.claude/settings.local.json']) {
            const decision = guard.execute(path);
            assert.equal(decision.allowed, false, path);
            assert.equal(decision.category, 'never-writable');
        }
    });
});

describe('DST-FR-08 — the agent can\'t touch the distribution wiring', () => {
    // DST-FR-08-UNIT-TST-01
    it('DST-FR-08-UNIT-TST-01: the shim, the lock and the committed git hooks are never writable once a run exists', () => {
        const store = new InMemoryStateStore();
        const git = new FixedGitRepository('feature/news-feed');
        const model = loadRoomModel();
        new InitRun(store, git, model, new FixedClock('2026-12-14T10:00:00.000Z'), new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const guard = new GuardWrite(store, git, model, new FixedProfileSource());
        for (const path of ['.pipeline/bin/pipeline', '.pipeline/framework.lock', '.githooks/pre-commit']) {
            const decision = guard.execute(path);
            assert.equal(decision.allowed, false, path);
            assert.equal(decision.category, 'never-writable', path);
        }
    });
});
