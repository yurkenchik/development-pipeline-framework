import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InitRun } from '../../src/application/InitRun.ts';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { EscapeRun } from '../../src/application/EscapeRun.ts';
import { ShowStatus } from '../../src/application/ShowStatus.ts';
import { StatusPrinter } from '../../src/cli/StatusPrinter.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

describe('ENG-FR-06 — status gives the re-entry banner', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let status: ShowStatus;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-11-15T10:00:00.000Z');
        status = new ShowStatus(store, git, model);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const advance = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        clock.set('2026-11-16T10:00:00.000Z');
        advance.execute();
        advance.execute();
        new EscapeRun(store, git, model, clock).execute({ to: 'requirements', reason: 'added NEWS-FR-09', trigger: null });
    });

    // ENG-FR-06-UNIT-TST-01
    it('ENG-FR-06-UNIT-TST-01: the banner names branch, room, entry date, pending return, parked, open items and last gate', () => {
        const text = new StatusPrinter(model).format(status.execute());
        assert.equal(text, [
            'Pipeline · branch feature/news-feed · Room: Requirements (entered 2026-11-16)',
            'Returning from ESC-001 (Requirements, added NEWS-FR-09) → gates up to Architecture re-run on advance',
            'Parked for this room: none',
            'Open: none',
            'Violations: none',
            'Drift flags: 0',
            "Due for this room's documentation pass: BUSINESS_ANALYSIS.md, REQUIREMENTS.md, CONTEXT.md, BLOCKERS.md, DECISIONS.md, README.md",
            'Last gate: Design · documentation · GatePassed · 2026-11-16',
        ].join('\n'));
    });

    // ENG-FR-06-UNIT-TST-02
    it('ENG-FR-06-UNIT-TST-02: --json carries the same data in a stable shape', () => {
        const view = status.execute();
        assert.deepEqual(Object.keys(view), [
            'branch', 'branchType', 'ladder', 'room', 'mode', 'slice', 'roomEnteredAt',
            'completed', 'opened', 'pendingReturn', 'parked', 'open', 'lastGate', 'violations', 'drift', 'due',
        ]);
        assert.equal(view.room, 'requirements');
        assert.deepEqual(view.pendingReturn, { escapeId: 'ESC-001', to: 'requirements', reason: 'added NEWS-FR-09', returnTo: 'architecture' });
        assert.equal(JSON.parse(JSON.stringify(view)).lastGate.verdict, 'GatePassed');
    });

    // ENG-FR-06-UNIT-TST-01 (open part, deferred from E1)
    it('ENG-FR-06: the banner lists the NeedsConsideration items the room\'s last gate left open', () => {
        const gates = new ScriptedGateRunner();
        gates.script('requirements:gate', 'NeedsConsideration');
        gates.openItems('requirements:gate', ['RC-05', 'RC-10']);
        new AdvanceRun(store, git, model, gates, clock, new RecordingRoadmapSink(), new FixedProfileSource()).execute();
        assert.deepEqual(status.execute().open, ['RC-05', 'RC-10']);
    });

    it('ENG-FR-06: a branch without state is told to init', () => {
        git.checkout('feature/other');
        assert.throws(() => status.execute(), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'not-initialised';
        });
    });
});
