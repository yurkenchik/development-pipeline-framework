import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InitRun } from '../../src/application/InitRun.ts';
import { ParkItem } from '../../src/application/ParkItem.ts';
import { ReadRoomContext } from '../../src/application/ReadRoomContext.ts';
import { PipelineRun } from '../../src/domain/PipelineRun.ts';
import { RoomContextPrinter } from '../../src/cli/RoomContextPrinter.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { FixedRoomBriefs } from '../support/FixedRoomBriefs.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const BELONGS = [
    '| Belongs here | Belongs elsewhere → park |',
    '|--------------|--------------------------|',
    '| "An editor must approve an article." | "Approval is a state machine." → Design |',
];

describe('HK-FR-06 / HK-FR-07 — the room is put in front of the agent', () => {
    const model = loadRoomModel();
    const printer = new RoomContextPrinter(model);
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let briefs: FixedRoomBriefs;
    let context: ReadRoomContext;
    let clock: FixedClock;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        briefs = new FixedRoomBriefs();
        briefs.set('requirements', { purpose: 'Settle what the product must do.', belongs: BELONGS });
        context = new ReadRoomContext(store, git, model, briefs);
        clock = new FixedClock('2026-12-08T10:00:00.000Z');
    });

    function open(): void {
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    }

    // HK-FR-06-UNIT-TST-01
    it('HK-FR-06-UNIT-TST-01: session start carries the status banner, the room purpose and the drift and human-only rules', () => {
        open();
        const text = printer.sessionStart(context.execute());
        assert.match(text, /^Pipeline · branch feature\/news-feed · Room: Requirements/);
        assert.match(text, /\nViolations: none\n/);
        assert.match(text, /Purpose of this room: Settle what the product must do\./);
        assert.match(text, /pipeline drift "<summary>" --belongs <room>/);
        assert.match(text, /escape.*resolve.*human/);
    });

    // HK-FR-06-UNIT-TST-01 (no run / no work branch)
    it('HK-FR-06-UNIT-TST-01: no run → which command opens one; main → no run lives here', () => {
        const none = printer.sessionStart(context.execute());
        assert.match(none, /No pipeline run on 'feature\/news-feed' yet/);
        assert.match(none, /pipeline init/);
        git.checkout('main');
        const main = printer.sessionStart(context.execute());
        assert.match(main, /work branch/);
        assert.equal(printer.everyPrompt(context.execute()), main, 'the prompt hook says the same');
    });

    // HK-FR-07-UNIT-TST-01
    it('HK-FR-07-UNIT-TST-01: every prompt carries room · mode · slice, parked items, open items, violations and the belongs table', () => {
        open();
        new ParkItem(store, git, model, clock).execute({ item: 'cache the feed', belongsTo: 'design', raisedBy: 'agent' });
        const lines = printer.everyPrompt(context.execute()).split('\n');
        assert.equal(lines[0], 'Pipeline room: Requirements · branch feature/news-feed');
        assert.ok(lines.includes('Parked for this room: none'));
        assert.ok(lines.includes('Open: none'));
        assert.ok(lines.includes('Violations: none'));
        assert.ok(lines.some((line) => line.includes('pipeline drift')));
        for (const row of BELONGS) {
            assert.ok(lines.includes(row), row);
        }
    });

    // HK-FR-07-UNIT-TST-02
    it('HK-FR-07-UNIT-TST-02: the context stays under 10,000 characters, trimmed from the table first, never the room line', () => {
        open();
        const rows = Array.from({ length: 400 }, (_, index) => `| "row ${index} ${'x'.repeat(40)}" | "elsewhere" → Design |`);
        briefs.set('requirements', { purpose: 'p', belongs: [...BELONGS, ...rows] });
        const text = printer.everyPrompt(context.execute());
        assert.ok(text.length < 10_000, `length ${text.length}`);
        assert.match(text, /^Pipeline room: Requirements/);
        assert.match(text, /Violations: none/, 'the run lines are kept');
        assert.match(text, /row 0 /, 'the table is trimmed from the bottom');
        assert.doesNotMatch(text, /row 399 /);
        assert.match(text, /table trimmed/);

        const snapshot = store.load('feature/news-feed');
        assert.ok(snapshot !== null);
        const run = PipelineRun.restore(snapshot, model);
        run.recordViolations(Array.from({ length: 300 }, (_, index) => ({ path: `src/main/${'y'.repeat(60)}/F${index}.java`, reason: 'production' })), 'sh x', clock.now());
        store.save(run.snapshot());
        const huge = printer.everyPrompt(context.execute());
        assert.ok(huge.length < 10_000, `length ${huge.length}`);
        assert.match(huge, /^Pipeline room: Requirements/);
    });
});
