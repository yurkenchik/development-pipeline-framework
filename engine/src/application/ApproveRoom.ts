import type { Approval } from '../domain/Approval.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { ApprovalResult } from './ApprovalResult.ts';
import type { DocumentReview } from './ApprovalReview.ts';
import type { ApprovalStore } from './ports/ApprovalStore.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { HumanConfirmation } from './ports/HumanConfirmation.ts';
import type { RoomDocuments } from './ports/RoomDocuments.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-20 (FW-DEC-45) — `pipeline approve`: the human approves the room's document in the version committed now.
export class ApproveRoom {
    private readonly runs: RunRepository;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly documents: RoomDocuments;
    private readonly approvals: ApprovalStore;
    private readonly human: HumanConfirmation;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, documents: RoomDocuments, approvals: ApprovalStore, human: HumanConfirmation, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.git = git;
        this.model = model;
        this.documents = documents;
        this.approvals = approvals;
        this.human = human;
        this.clock = clock;
    }

    public execute(note: string | null): ApprovalResult {
        const run = this.runs.current().snapshot();
        if (!run.opened) {
            throw new PipelineRefusal('run-not-open', "ValidationRun::RunStart hasn't passed yet; no room is open, so there is nothing to approve.");
        }
        const wanted = this.model.approvalOf(run.room);
        if (wanted === null) {
            throw new PipelineRefusal('approve-wrong-room', `'pipeline approve' works in ${this.model.approvalRooms().join(' and ')}; the run is in ${this.model.title(run.room)}.`);
        }
        const committed = this.committed(wanted.document);
        const slug = run.branch.replaceAll('/', '--');
        const stage = this.model.evidenceStage(run.room);
        const earlier = this.approvals.find(slug, stage);
        const reviews = committed.map((document) => this.review(document, earlier));
        if (earlier !== null && reviews.every((review) => review.state === 'unchanged') && this.stillHolds(earlier)) {
            return { outcome: 'unchanged', approval: earlier };
        }
        if (!this.human.available()) {
            throw new PipelineRefusal('approve-needs-terminal', "'pipeline approve' asks a person: run it in your own terminal, without pipes. There is no flag that answers for you.");
        }
        if (!this.human.confirm({ room: this.model.title(run.room), documents: reviews })) {
            return { outcome: 'declined', approval: null };
        }
        const text = note?.trim() ?? '';
        const approval: Approval = {
            constraintId: wanted.constraint,
            documents: committed,
            decisions: reviews.flatMap((review) => review.decisions.map((entry) => (entry.id.length > 0 ? entry.id : entry.decision))),
            note: text.length === 0 ? null : text,
            at: this.clock.now(),
        };
        this.approvals.record(slug, stage, approval);
        return { outcome: 'approved', approval };
    }

    // Only a committed version can be approved: the record names its blob, and the reviewer and CI must be able to read it.
    private committed(fileName: string): Approval['documents'] {
        const paths = this.documents.ofRun(fileName);
        if (paths.length === 0) {
            throw new PipelineRefusal('approve-no-document', `No ${fileName} in a workspace this branch changed — write and commit it first.`);
        }
        const dirty = new Set(this.git.uncommittedPaths());
        const found = paths.map((path) => ({ path, blob: dirty.has(path) ? null : this.documents.committedBlob(path) }));
        const missing = found.filter((document) => document.blob === null).map((document) => document.path);
        if (missing.length > 0) {
            throw new PipelineRefusal('approve-uncommitted', `Commit before approving — not committed: ${missing.join(', ')}.`);
        }
        return found.map(({ path, blob }) => ({ path, blob: blob as string }));
    }

    private review(document: Approval['documents'][number], earlier: Approval | null): DocumentReview {
        const before = earlier?.documents.find((entry) => entry.path === document.path)?.blob ?? null;
        const state = before === null ? 'new' : before === document.blob ? 'unchanged' : 'changed';
        return {
            path: document.path,
            state,
            diff: before !== null && state === 'changed' ? this.documents.diffSince(before, document.path) : null,
            decisions: this.documents.oneWayDecisions(document.path),
        };
    }

    // An earlier approval may list a document this branch has since removed or put back: then it is given again.
    private stillHolds(earlier: Approval): boolean {
        return earlier.documents.every((entry) => this.documents.committedBlob(entry.path) === entry.blob);
    }
}
