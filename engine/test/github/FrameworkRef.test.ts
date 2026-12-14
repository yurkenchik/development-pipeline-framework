import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CheckBranch } from '../../src/application/CheckBranch.ts';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { FileProfileSource } from '../../src/infrastructure/FileProfileSource.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { DEFAULT_PROFILE, FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { StaticGeneratedFiles } from '../support/StaticGeneratedFiles.ts';
import { PROFILE } from '../support/hostRepo.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function profileWith(row: string | null): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-profile-'));
    const lines = PROFILE.split('\n').filter((line) => !line.startsWith('| Framework ref |'));
    if (row !== null) {
        lines.splice(lines.indexOf('|-------|-------|') + 1, 0, row);
    }
    writeFileSync(join(root, 'pipeline.profile'), lines.join('\n'));
    return root;
}

describe('CI-FR-12 — the profile pins the framework CI fetches (OP-C5)', () => {
    // CI-FR-12-UNIT-TST-01
    it('CI-FR-12-UNIT-TST-01: the Framework ref row is read as repository @ ref; absent or still a template → none', () => {
        const pinned = profileWith('| Framework ref | `https://github.com/acme/development-pipeline-framework` @ `v1.2.0` — what CI fetches |');
        assert.deepEqual(new FileProfileSource(pinned).load().frameworkRef, { repository: 'https://github.com/acme/development-pipeline-framework', ref: 'v1.2.0' });
        assert.equal(new FileProfileSource(profileWith(null)).load().frameworkRef, null);
        assert.equal(new FileProfileSource(profileWith('| Framework ref | `{{repo url}}` @ `{{tag or commit}}` |')).load().frameworkRef, null);
    });

    // CI-FR-12-UNIT-TST-02
    it('CI-FR-12-UNIT-TST-02: pipeline ci fails a missing or unpinned Framework ref — a tag or a commit, never a moving branch', () => {
        const model = loadRoomModel();
        const store = new InMemoryStateStore();
        const git = new FixedGitRepository('feature/news-feed');
        const clock = new FixedClock('2026-12-10T10:00:00.000Z');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        for (let step = 0; step < 10 && store.load('feature/news-feed')?.completed !== true; step += 1) {
            advance.execute();
        }
        const verdict = (frameworkRef: { repository: string; ref: string } | null): { verdict: string; summary: string } => {
            const result = new CheckBranch(store, model, new ScriptedGateRunner(), new StaticGeneratedFiles([]), { execute: () => [] },
                new FixedProfileSource({ ...DEFAULT_PROFILE, frameworkRef })).execute('feature/news-feed');
            const check = result.checks.find((item) => item.name === 'Framework ref');
            assert.ok(check !== undefined);
            return { verdict: result.verdict, summary: check.summary };
        };
        const repository = 'https://github.com/acme/development-pipeline-framework';
        assert.equal(verdict({ repository, ref: 'v1.2.0' }).verdict, 'GatePassed');
        assert.equal(verdict({ repository, ref: '3f2a9c1e0b7d4a6f8e5c2b1a0d9e8f7c6b5a4d3e' }).verdict, 'GatePassed');
        assert.match(verdict(null).summary, /no Framework ref in pipeline\.profile/);
        assert.match(verdict({ repository, ref: 'main' }).summary, /'main' is not pinned — use a release tag \(v1\.2\.0\) or a commit SHA/);
    });
});
