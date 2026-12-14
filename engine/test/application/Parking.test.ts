import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { InitRun } from '../../src/application/InitRun.ts';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { ParkItem } from '../../src/application/ParkItem.ts';
import { ResolveParkedItem } from '../../src/application/ResolveParkedItem.ts';
import { ShowStatus } from '../../src/application/ShowStatus.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('ENG-FR-07 / ENG-FR-08 — parking looks forward and is resolved before its room’s gate', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let gates: ScriptedGateRunner;
    let roadmap: RecordingRoadmapSink;
    let advance: AdvanceRun;
    let park: ParkItem;
    let resolve: ResolveParkedItem;

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        gates = new ScriptedGateRunner();
        roadmap = new RecordingRoadmapSink();
        advance = new AdvanceRun(store, git, model, gates, clock, roadmap, new FixedProfileSource());
        park = new ParkItem(store, git, model, clock);
        resolve = new ResolveParkedItem(store, git, model, clock);
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    });

    // ENG-FR-07-UNIT-TST-01
    it('ENG-FR-07-UNIT-TST-01: an idea for a later room, or for the roadmap, is recorded as PARK-NNN', () => {
        const first = park.execute({ item: 'feed caching', belongsTo: 'architecture', raisedBy: 'agent' });
        assert.deepEqual(first, {
            id: 'PARK-001',
            raisedIn: 'requirements',
            belongsTo: 'architecture',
            item: 'feed caching',
            raisedBy: 'agent',
            date: '2026-12-07T10:00:00.000Z',
            status: 'parked',
            resolution: null,
            resolvedOn: null,
        });
        assert.equal(park.execute({ item: 'mobile app', belongsTo: 'roadmap', raisedBy: 'human' }).id, 'PARK-002');
        assert.equal(store.load('feature/news-feed')?.parked.length, 2);
        assert.equal(store.load('feature/news-feed')?.room, 'requirements', 'parking never moves the run');
    });

    // ENG-FR-07-UNIT-TST-02
    it('ENG-FR-07-UNIT-TST-02: the current or an earlier room is refused as an Escape candidate', () => {
        advance.execute();
        assert.throws(() => park.execute({ item: 'tweak scope', belongsTo: 'design', raisedBy: 'agent' }), refusedWith('park-not-forward'));
        assert.throws(() => park.execute({ item: 'missing actor', belongsTo: 'requirements', raisedBy: 'agent' }), (error: unknown) => {
            return error instanceof PipelineRefusal && error.code === 'park-not-forward' && /Escape candidate/.test(error.message);
        });
        assert.throws(() => park.execute({ item: 'x', belongsTo: 'final', raisedBy: 'agent' }), refusedWith('park-unknown-target'));
        assert.throws(() => park.execute({ item: 'x', belongsTo: 'somewhere', raisedBy: 'agent' }), refusedWith('park-unknown-target'));
        assert.throws(() => park.execute({ item: '  ', belongsTo: 'testing', raisedBy: 'agent' }), refusedWith('park-needs-item'));
        assert.equal(store.load('feature/news-feed')?.parked.length, 0);
    });

    // ENG-FR-08-UNIT-TST-01
    it('ENG-FR-08-UNIT-TST-01: take and drop only in the item’s own room; a drop needs a reason', () => {
        park.execute({ item: 'pagination strategy', belongsTo: 'design', raisedBy: 'agent' });
        park.execute({ item: 'feed caching', belongsTo: 'design', raisedBy: 'agent' });
        assert.throws(() => resolve.take('PARK-001'), refusedWith('park-not-current-room'));
        advance.execute();

        assert.throws(() => resolve.drop('PARK-002', ' '), refusedWith('park-drop-needs-reason'));
        assert.throws(() => resolve.take('PARK-009'), refusedWith('park-unknown-item'));
        const taken = resolve.take('PARK-001');
        assert.equal(taken.status, 'taken');
        const dropped = resolve.drop('PARK-002', 'CDN covers it');
        assert.equal(dropped.status, 'dropped');
        assert.equal(dropped.resolution, 'CDN covers it');
        assert.throws(() => resolve.take('PARK-002'), refusedWith('park-already-resolved'));
    });

    // ENG-FR-08-UNIT-TST-02 · ENG-FR-04-UNIT-TST-03
    it('ENG-FR-08-UNIT-TST-02 / ENG-FR-04-UNIT-TST-03: an open item keeps its room — the gate is not even run', () => {
        park.execute({ item: 'pagination strategy', belongsTo: 'design', raisedBy: 'agent' });
        advance.execute();
        gates.calls.length = 0;

        const blocked = advance.execute();
        assert.equal(blocked.moved, false);
        assert.deepEqual(gates.calls, []);
        assert.equal(blocked.outcomes[0]?.verdict, 'GateFailed');
        assert.match(blocked.outcomes[0]?.summary ?? '', /PARK-001/);

        resolve.drop('PARK-001', 'out of scope for v1');
        assert.equal(advance.execute().to, 'architecture');
    });

    // ENG-FR-08-UNIT-TST-03
    it('ENG-FR-08-UNIT-TST-03: at Final, roadmap items and items for rooms outside the ladder go to ROADMAP.md', () => {
        git.checkout('analysis/reader-habits');
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        park.execute({ item: 'reader segments service', belongsTo: 'architecture', raisedBy: 'human' });
        park.execute({ item: 'mobile app', belongsTo: 'roadmap', raisedBy: 'agent' });
        park.execute({ item: 'persona wording', belongsTo: 'design', raisedBy: 'agent' });
        advance.execute();
        resolve.take('PARK-003');
        advance.execute();

        const state = store.load('analysis/reader-habits');
        assert.equal(state?.room, 'final');
        assert.deepEqual(roadmap.received.map((entry) => entry.items.map((item) => item.id)), [['PARK-001', 'PARK-002']]);
        assert.equal(roadmap.received[0]?.branch, 'analysis/reader-habits');
        assert.deepEqual(state?.parked.map((item) => item.status), ['roadmap', 'roadmap', 'taken'], 'nothing disappears silently');
    });

    // ENG-FR-06-UNIT-TST-01 (parked part, deferred from E1)
    it('ENG-FR-06: the banner shows the items parked for the room that just opened', () => {
        park.execute({ item: 'pagination strategy', belongsTo: 'design', raisedBy: 'agent' });
        park.execute({ item: 'feed caching', belongsTo: 'architecture', raisedBy: 'agent' });
        const moved = advance.execute();
        assert.deepEqual(moved.parkedHere.map((item) => item.id), ['PARK-001']);
        const view = new ShowStatus(store, git, model).execute();
        assert.deepEqual(view.parked, ['PARK-001 "pagination strategy"']);
    });
});
