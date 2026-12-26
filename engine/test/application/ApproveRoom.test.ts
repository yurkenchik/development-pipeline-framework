import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import type { ApprovalReview } from '../../src/application/ApprovalReview.ts';
import type { ApprovalStore } from '../../src/application/ports/ApprovalStore.ts';
import type { HumanConfirmation } from '../../src/application/ports/HumanConfirmation.ts';
import type { RoomDocuments } from '../../src/application/ports/RoomDocuments.ts';
import type { Approval } from '../../src/domain/Approval.ts';
import type { OneWayDecision } from '../../src/domain/OneWayDecision.ts';
import { AdvanceRun } from '../../src/application/AdvanceRun.ts';
import { ApproveRoom } from '../../src/application/ApproveRoom.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { ApprovalPrinter } from '../../src/cli/ApprovalPrinter.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { RecordingRoadmapSink } from '../support/RecordingRoadmapSink.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const DESIGN = 'docs/news-feed/system-design.md';

class Documents implements RoomDocuments {
    public blobs = new Map<string, string>();
    public decisions: ReadonlyArray<OneWayDecision> = [];

    public ofRun(fileName: string): ReadonlyArray<string> {
        return [...this.blobs.keys()].filter((path) => path.endsWith(`/${fileName}`));
    }

    public committedBlob(path: string): string | null {
        return this.blobs.get(path) ?? null;
    }

    public diffSince(blob: string, path: string): string | null {
        return `diff ${blob}..${this.blobs.get(path)}`;
    }

    public oneWayDecisions(): ReadonlyArray<OneWayDecision> {
        return this.decisions;
    }
}

class Person implements HumanConfirmation {
    public atTerminal = true;
    public answer = true;
    public readonly asked: Array<ApprovalReview> = [];

    public available(): boolean {
        return this.atTerminal;
    }

    public confirm(review: ApprovalReview): boolean {
        this.asked.push(review);
        return this.answer;
    }
}

class Approvals implements ApprovalStore {
    public readonly entries = new Map<string, Approval>();

    public find(branchSlug: string, stage: string): Approval | null {
        return this.entries.get(`${branchSlug}/${stage}`) ?? null;
    }

    public record(branchSlug: string, stage: string, approval: Approval): void {
        this.entries.set(`${branchSlug}/${stage}`, approval);
    }
}

describe('ENG-FR-20 — pipeline approve', () => {
    const model = loadRoomModel();
    let git: FixedGitRepository;
    let documents: Documents;
    let person: Person;
    let approvals: Approvals;
    let approve: (note?: string | null) => ReturnType<ApproveRoom['execute']>;
    let advance: () => void;

    const refusedWith = (code: string, detail: RegExp): void => {
        assert.throws(() => approve(), (error: unknown) => error instanceof PipelineRefusal && error.code === code && detail.test(error.message));
        assert.equal(approvals.entries.size, 0, 'nothing recorded');
    };

    beforeEach(() => {
        const store = new InMemoryStateStore();
        const clock = new FixedClock('2026-12-26T12:00:00.000Z');
        git = new FixedGitRepository('feature/news-feed');
        documents = new Documents();
        person = new Person();
        approvals = new Approvals();
        new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
        const mover = new AdvanceRun(store, git, model, new ScriptedGateRunner(), clock, new RecordingRoadmapSink(), new FixedProfileSource());
        advance = () => { mover.execute(); };
        approve = (note = null) => new ApproveRoom(store, git, model, documents, approvals, person, clock).execute(note);
        documents.blobs.set(DESIGN, 'aaa');
    });

    // ENG-FR-20-UNIT-TST-01
    it('ENG-FR-20-UNIT-TST-01: a "y" records the constraint, each document with its blob, the decisions shown and the note', () => {
        advance();
        documents.decisions = [{ id: 'NEWS-DEC-02', decision: 'one feed store' }, { id: '', decision: 'no drafts' }];
        assert.equal(approve('  as discussed ').outcome, 'approved');
        assert.deepEqual(approvals.find('feature--news-feed', 'system-design'), {
            constraintId: 'SD-02', documents: [{ path: DESIGN, blob: 'aaa' }], decisions: ['NEWS-DEC-02', 'no drafts'], note: 'as discussed', at: '2026-12-26T12:00:00.000Z',
        });
        assert.equal(new ApprovalPrinter().review(person.asked[0] as ApprovalReview), [
            `Design · ${DESIGN}`, 'Decisions that are hard to reverse:', '  NEWS-DEC-02  one feed store', '  no drafts',
        ].join('\n'));

        advance();
        documents.blobs.set('docs/news-feed/ARCHITECTURE.md', 'bbb');
        approve();
        assert.equal(approvals.find('feature--news-feed', 'architecture')?.constraintId, 'AR-21');
    });

    // ENG-FR-20-UNIT-TST-02
    it('ENG-FR-20-UNIT-TST-02: refused in another room, with no document, with an uncommitted one, and without a terminal; "n" records nothing', () => {
        refusedWith('approve-wrong-room', /Design and Architecture; the run is in Requirements/);
        advance();
        documents.blobs.clear();
        refusedWith('approve-no-document', /system-design\.md/);
        documents.blobs.set(DESIGN, 'aaa');
        git.edit(DESIGN);
        refusedWith('approve-uncommitted', /docs\/news-feed\/system-design\.md/);
        git.commit('c1');
        person.atTerminal = false;
        refusedWith('approve-needs-terminal', /your own terminal/);
        assert.equal(person.asked.length, 0);
        person.atTerminal = true;
        person.answer = false;
        assert.equal(approve().outcome, 'declined');
        assert.equal(approvals.entries.size, 0);
    });

    // ENG-FR-20-UNIT-TST-03
    it('ENG-FR-20-UNIT-TST-03: unchanged → nothing is asked or recorded; changed → the diff since the approved version is shown first', () => {
        advance();
        approve();
        assert.equal(approve().outcome, 'unchanged');
        assert.equal(person.asked.length, 1);
        documents.blobs.set(DESIGN, 'ccc');
        documents.blobs.set('docs/accounts/system-design.md', 'ddd');
        assert.equal(approve().outcome, 'approved');
        const text = new ApprovalPrinter().review(person.asked[1] as ApprovalReview);
        assert.match(text, /system-design\.md \(changed since you approved it\)\ndiff aaa\.\.ccc\n/);
        assert.match(text, /docs\/accounts\/system-design\.md\nDecisions that are hard to reverse: none listed$/);
        assert.equal(approvals.find('feature--news-feed', 'system-design')?.documents.length, 2);
    });

    // ENG-FR-20-UNIT-TST-07
    it('ENG-FR-20-UNIT-TST-07: control sequences in a document cannot hide text from the human', () => {
        const text = new ApprovalPrinter().review({ room: 'Design', documents: [{ path: DESIGN, state: 'changed', diff: '+drop the audit log\u001b[2K\rnothing\r\n+ok', decisions: [] }] });
        assert.doesNotMatch(text, /[\u001b\r]/);
        assert.match(text, /drop the audit log/);
    });
});
