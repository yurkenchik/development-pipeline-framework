import type { RoomModel } from '../domain/RoomModel.ts';
import type { WriteDecision } from '../domain/WriteDecision.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { SnapshotStore } from './ports/SnapshotStore.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { WorkingTree } from './ports/WorkingTree.ts';
import type { ShellWatchResult } from './ShellWatchResult.ts';
import { isEngineOwned } from '../domain/EngineOwnedPaths.ts';
import { PipelineRun } from '../domain/PipelineRun.ts';
import { ShellCommand } from '../domain/ShellCommand.ts';
import { GuardWrite } from './GuardWrite.ts';

// The before-snapshot also carries HEAD, under a key no path can have (a NUL never occurs in a path).
const HEAD_KEY = '\u0000HEAD';

// HK-FR-04 / HK-FR-05 — the Bash guard. Before: human-only engine calls are refused, otherwise the tree is snapshotted.
// After: every path that changed is asked of the write guard; refused changes become violations. Nothing is reverted.
export class WatchShellCommand {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly tree: WorkingTree;
    private readonly snapshots: SnapshotStore;
    private readonly clock: Clock;
    private readonly guard: GuardWrite;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, profile: ProfileSource, tree: WorkingTree, snapshots: SnapshotStore, clock: Clock) {
        this.store = store;
        this.git = git;
        this.model = model;
        this.tree = tree;
        this.snapshots = snapshots;
        this.clock = clock;
        this.guard = new GuardWrite(store, git, model, profile);
    }

    // Returns the refusal shown to the agent, or null when the command may run.
    public before(toolUseId: string, command: string): string | null {
        const call = new ShellCommand(command).humanOnlyCall();
        if (call !== null) {
            return `'pipeline ${call}' is the human's to run (ROOMS.md §3.2, FW-DEC-07): propose it, never run it. Ask the human to type it in their own terminal.`;
        }
        this.snapshots.save(toolUseId, { ...this.tree.snapshot(), [HEAD_KEY]: this.git.head() ?? '' });
        return null;
    }

    public after(toolUseId: string, command: string): ShellWatchResult {
        const saved = this.snapshots.take(toolUseId);
        if (saved === null) {
            return { unchecked: true, refused: [], violations: [] };
        }
        const { [HEAD_KEY]: headBefore, ...before } = saved;
        const after = this.tree.snapshot();
        const why = new ShellCommand(command).whyNotEngineOnly();
        const engineOnly = why === null;
        // A command that moved HEAD (checkout, switch, merge, pull) rewrites files to the new HEAD's content: git wrote
        // those, not the agent. What the moved-to commits contain is judged per commit by CommitRooms (pre-push, CI).
        // B7 — a snapshot without HEAD was taken by an older engine (the command itself changed the pinned version, as
        // merging an upgrade does): HEAD may have moved, so a file equal to the new HEAD is not charged either.
        const headMoved = headBefore === undefined || headBefore !== (this.git.head() ?? '');
        const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
            .filter((path) => before[path] !== after[path])
            .filter((path) => !(engineOnly && isEngineOwned(path)))
            .filter((path) => !(headMoved && this.tree.matchesHead(path)))
            .sort();
        // HK-FR-05 — an engine-owned path refused because the command was not read as a plain engine call says why.
        const refused: Array<WriteDecision> = changed.map((path) => this.guard.execute(path)).filter((decision) => !decision.allowed)
            .map((decision) => (why !== null && isEngineOwned(decision.path) ? { ...decision, reason: `${decision.reason} (the command was not read as a plain engine call: ${why})` } : decision));
        return { unchecked: false, refused, violations: this.record(refused, command) };
    }

    private record(refused: ReadonlyArray<WriteDecision>, command: string): ShellWatchResult['violations'] {
        const snapshot = refused.length === 0 ? null : this.store.load(this.git.currentBranch());
        if (snapshot === null) {
            return [];
        }
        const run = PipelineRun.restore(snapshot, this.model);
        const recorded = run.recordViolations(refused, command, this.clock.now());
        this.store.save(run.snapshot());
        return recorded;
    }
}
