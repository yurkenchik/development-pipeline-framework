import type { BranchCommit } from './BranchCommit.ts';
import type { BranchType } from './BranchType.ts';
import type { HostProfile } from './HostProfile.ts';
import type { RoomId } from './RoomId.ts';
import type { RoomMark } from './RoomMark.ts';
import type { RoomModel } from './RoomModel.ts';
import { isEngineOwned } from './EngineOwnedPaths.ts';
import { WritePolicy } from './WritePolicy.ts';

// Not the room's to decide: the engine's own state and the human's hook settings (reviewed, OP-C1).
const NOT_ROOM_PATHS: ReadonlyArray<string> = ['.claude/settings.json', '.claude/settings.local.json'];
// DST-FR-08 — the committed git hooks are wiring: reviewed (CODEOWNERS) and drift-checked, not room work.
const WIRING = '.githooks/';
const REQUIREMENTS = 'REQUIREMENTS.md';

interface RunShape {
    readonly branchSlug: string;
    readonly branchType: BranchType;
    readonly ladder: ReadonlyArray<RoomId>;
}

type Segment = { readonly kind: 'before-open' } | { readonly kind: 'room'; readonly room: RoomId } | { readonly kind: 'complete' };

// CI-FR-05 — every commit since the base is attributed to the room open when it was made (the last room move before it,
// CI-FR-14) and each path it touches is asked of that room's write table. Testing is checked at room level (its modes
// together = Alignment); the order inside Testing is CI-FR-06's.
export class CommitRooms {
    private readonly model: RoomModel;
    private readonly policy: WritePolicy;
    private readonly run: RunShape;

    public constructor(model: RoomModel, profile: HostProfile, run: RunShape) {
        this.model = model;
        this.policy = new WritePolicy(model, profile);
        this.run = run;
    }

    // `requirementsChange` answers the Testing exception for one REQUIREMENTS.md change (RequirementsColumns).
    public problems(commits: ReadonlyArray<BranchCommit>, marks: ReadonlyArray<RoomMark>,
        requirementsChange: (commit: BranchCommit, path: string) => ReadonlyArray<string> = () => []): Array<string> {
        const broken = this.brokenMarks(marks);
        if (broken.length > 0) {
            return broken;
        }
        return commits.flatMap((commit, index) => {
            const segment = this.segmentOf(index, marks);
            return commit.paths
                .filter((path) => !isEngineOwned(path) && !path.startsWith(WIRING) && !NOT_ROOM_PATHS.includes(path))
                .flatMap((path) => this.check(commit, path, segment, requirementsChange));
        });
    }

    // CI-FR-06 — the room each commit was made in (null before RunStart passed and after the run completed).
    public roomsOf(commits: ReadonlyArray<BranchCommit>, marks: ReadonlyArray<RoomMark>): Array<RoomId | null> {
        return commits.map((_commit, index) => {
            const segment = this.segmentOf(index, marks);
            return segment.kind === 'room' ? segment.room : null;
        });
    }

    private brokenMarks(marks: ReadonlyArray<RoomMark>): Array<string> {
        const lost = marks.filter((mark) => mark.position === null)
            .map((mark) => `${mark.event} into ${this.model.title(mark.room)} was recorded at ${(mark.head ?? '?').slice(0, 7)}, which is not on this branch — rebased or rewritten after the run started? Update a work branch by merge, not rebase.`);
        if (lost.length > 0) {
            return lost;
        }
        const positions = marks.map((mark) => mark.position ?? -1);
        return positions.some((position, index) => index > 0 && position < (positions[index - 1] ?? -1))
            ? ['room moves are out of commit order — the recorded history does not match the branch']
            : [];
    }

    private segmentOf(index: number, marks: ReadonlyArray<RoomMark>): Segment {
        const last = [...marks].reverse().find((mark) => (mark.position ?? -1) < index);
        if (last === undefined || last.event === 'init') {
            return { kind: 'before-open' };
        }
        return last.event === 'complete' ? { kind: 'complete' } : { kind: 'room', room: last.room };
    }

    private check(commit: BranchCommit, path: string, segment: Segment, requirementsChange: (commit: BranchCommit, path: string) => ReadonlyArray<string>): Array<string> {
        if (segment.kind === 'before-open') {
            return this.model.alwaysWritablePaths().includes(path) ? [] : [`${commit.sha}: ${path} — before RunStart passed, only ${this.model.alwaysWritablePaths().join(', ')} is committed`];
        }
        if (segment.kind === 'complete') {
            return [`${commit.sha}: ${path} — the run is complete; nothing but the engine's own paths (.pipeline/, ROADMAP.md) is committed after it`];
        }
        const room = segment.room;
        const decision = this.policy.decide({
            branchSlug: this.run.branchSlug, branchType: this.run.branchType, ladder: this.run.ladder,
            room, mode: this.model.hasModes(room) ? 'alignment' : null, opened: true, completed: false,
        }, path);
        if (!decision.allowed) {
            return [`${commit.sha}: ${path} — ${decision.reason}`];
        }
        const exception = this.model.fragments().exceptions.some((entry) => entry.fragment === REQUIREMENTS && entry.room === room);
        if (exception && decision.category === 'fragment' && path.endsWith(`/${REQUIREMENTS}`)) {
            return requirementsChange(commit, path).map((problem) => `${commit.sha}: ${path} ${problem} — in ${this.model.title(room)} only status and coverage change`);
        }
        return [];
    }
}
