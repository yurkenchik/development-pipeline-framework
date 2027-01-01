import type { BranchCommit } from '../domain/BranchCommit.ts';
import type { CiCheck } from '../domain/CiCheck.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import type { RoomMark } from '../domain/RoomMark.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { HistoryChecks } from './HistoryChecks.ts';
import type { BranchHistory } from './ports/BranchHistory.ts';
import type { CommitSuite } from './ports/CommitSuite.ts';
import type { HumanRecords } from './ports/HumanRecords.ts';
import type { PassedCommits } from './ports/PassedCommits.ts';
import { CommitRooms } from '../domain/CommitRooms.ts';
import { DocsImpactTrailer } from '../domain/DocsImpactTrailer.ts';
import { GlobPattern } from '../domain/GlobPattern.ts';
import { HistoryReplay } from '../domain/HistoryReplay.ts';
import { RequirementsColumns } from '../domain/RequirementsColumns.ts';
import { TestBeforeProduction } from '../domain/TestBeforeProduction.ts';

const MOVES: ReadonlySet<string> = new Set(['init', 'open', 'advance', 'escape', 'complete']);
const REVIEWED_PATHS: ReadonlyArray<string> = ['pipeline.profile', '.claude/settings.json', '.claude/settings.local.json'];
const ATTESTATIONS = '.pipeline/attestations/';

// CI-FR-05..10 — what only the branch's history shows: the room each commit was made in, the order inside Testing,
// the documentation declaration, the suite on every committed state, and the human records the reviewer must see.
export class CheckHistory implements HistoryChecks {
    private readonly model: RoomModel;
    private readonly branch: BranchHistory;
    private readonly suite: CommitSuite;
    private readonly passed: PassedCommits;
    private readonly human: HumanRecords;

    public constructor(model: RoomModel, branch: BranchHistory, suite: CommitSuite, passed: PassedCommits, human: HumanRecords) {
        this.model = model;
        this.branch = branch;
        this.suite = suite;
        this.passed = passed;
        this.human = human;
    }

    public execute(run: RunSnapshot, profile: PipelineProfile): ReadonlyArray<CiCheck> {
        const base = this.branch.mergeBase(profile.baseBranch);
        const commits = this.branch.commits(base);
        const slug = run.branch.replaceAll('/', '--');
        const rooms = new CommitRooms(this.model, profile, { branchSlug: slug, branchType: run.branchType, ladder: run.ladder });
        const marks = this.marks(run, base, commits);
        const roomCheck = marks === null
            ? ['the run\'s moves carry no commits (recorded before G7) — commits cannot be tied to rooms']
            : rooms.problems(commits, marks, (commit, path) => this.requirementsChange(commit, path));
        const testsFirst = new TestBeforeProduction(profile.testGlobs, profile.productionGlobs);
        const order = marks === null ? [] : testsFirst
            .problems(commits, rooms.roomsOf(commits, marks), run.slices.some((slice) => slice.reproImpossible));
        return [
            this.check('History replay', new HistoryReplay(this.model).problems(run), 'the moves replay through the room model'),
            this.check('Commit rooms', roomCheck, `${commits.length} commit(s), each inside its room`),
            this.check('Test before production', order, 'tests committed before production in Testing'),
            this.check('Docs-Impact', this.docsImpact(commits, profile), 'every code commit declares its documentation impact'),
            this.everyCommitGreen(commits, testsFirst, profile.fullSuiteCommand),
            this.humanRecords(run, slug, base),
        ];
    }

    // CI-FR-14 — each move's HEAD placed on the commit list: after commit i, or -1 at / below the base, or null if lost.
    private marks(run: RunSnapshot, base: string, commits: ReadonlyArray<BranchCommit>): ReadonlyArray<RoomMark> | null {
        const moves = run.history.filter((entry) => MOVES.has(entry.event));
        if (moves.some((entry) => typeof entry.head !== 'string' || entry.room === undefined)) {
            return null;
        }
        const index = new Map(commits.map((commit, position) => [commit.sha, position]));
        return moves.map((entry) => {
            const head = entry.head as string;
            const position = index.get(head) ?? (this.branch.isAncestor(head, base) ? -1 : null);
            return { event: entry.event, position, room: entry.room as NonNullable<typeof entry.room>, head };
        });
    }

    private requirementsChange(commit: BranchCommit, path: string): ReadonlyArray<string> {
        const before = commit.parent === undefined ? null : this.branch.fileAt(commit.parent, path);
        const after = this.branch.fileAt(commit.sha, path);
        if (before === null || after === null) {
            return [after === null ? 'was deleted' : 'was created'];
        }
        return new RequirementsColumns().changesOutsideStatus(before, after);
    }

    // CI-FR-09 — merges carry git's own message; their conflict resolutions are checked by room, not by trailer.
    private docsImpact(commits: ReadonlyArray<BranchCommit>, profile: PipelineProfile): Array<string> {
        const code = [...profile.testGlobs, ...profile.productionGlobs].map((glob) => new GlobPattern(glob));
        const trailer = new DocsImpactTrailer();
        return commits
            .filter((commit) => commit.merge !== true && commit.paths.some((path) => code.some((glob) => glob.matches(path))))
            .flatMap((commit) => {
                const problem = trailer.problem(commit.message ?? '');
                return problem === null ? [] : [`${commit.sha}: ${problem}`];
            });
    }

    // CI-FR-07 (OP-C3) — the profile's full suite on every commit; a commit already green with the same command is skipped.
    // TS-01 wants a test committed before its code, so a red commit that touches no production path passes once a later
    // commit is green (B12). A commit that touches production, and the last one, must be green themselves.
    private everyCommitGreen(commits: ReadonlyArray<BranchCommit>, order: TestBeforeProduction, command: string | null): CiCheck {
        if (command === null) {
            return this.check('Every commit green', ['no Full-suite command in pipeline.profile'], '');
        }
        const red: Array<{ readonly commit: BranchCommit; readonly position: number; readonly tail: string }> = [];
        let lastGreen = -1;
        let skipped = 0;
        for (const [position, commit] of commits.entries()) {
            if (this.passed.has(commit.sha, command)) {
                skipped += 1;
                lastGreen = position;
                continue;
            }
            const result = this.suite.run(commit.sha, command);
            if (result.passed) {
                this.passed.add(commit.sha, command);
                lastGreen = position;
            } else {
                red.push({ commit, position, tail: result.tail });
            }
        }
        const allowed = red.filter((entry) => entry.position < lastGreen && !order.touchesProduction(entry.commit));
        const problems = red.filter((entry) => !allowed.includes(entry)).map((entry) => `${entry.commit.sha} failed \`${command}\`: ${entry.tail}`);
        const notes = [
            ...(skipped > 0 ? [` (${skipped} already green)`] : []),
            ...(allowed.length > 0 ? [` · red before their code, green later: ${allowed.map((entry) => entry.commit.sha).join(', ')}`] : []),
        ].join('');
        return this.check('Every commit green', problems, `\`${command}\` green on ${commits.length - allowed.length} commit(s)${notes}`);
    }

    // CI-FR-10 (OP-C1) — what only a human may do, listed for the reviewer. Never fails: review is the guard.
    private humanRecords(run: RunSnapshot, slug: string, base: string): CiCheck {
        const changed = this.branch.changedSince(base).filter((path) => path.startsWith(ATTESTATIONS) || REVIEWED_PATHS.includes(path));
        const lines = [
            ...run.escapes.map((escape) => `${escape.id} ${this.model.title(escape.from)} → ${this.model.title(escape.to)}: ${escape.reason}`),
            ...this.human.resolutions(slug),
            ...this.human.approvals(slug),
            ...run.violations.filter((violation) => violation.status === 'resolved').map((violation) => `${violation.id} ${violation.path}: ${violation.resolution ?? ''}`),
            ...changed.map((path) => `changed: ${path}`),
        ];
        return { name: 'Human records', verdict: 'GatePassed', summary: lines.length === 0 ? 'none — nothing for the reviewer' : `for the reviewer: ${lines.join(' · ')}` };
    }

    private check(name: string, problems: ReadonlyArray<string>, passed: string): CiCheck {
        return problems.length === 0 ? { name, verdict: 'GatePassed', summary: passed } : { name, verdict: 'GateFailed', summary: problems.join('; ') };
    }
}
