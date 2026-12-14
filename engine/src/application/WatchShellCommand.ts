import type { RoomModel } from '../domain/RoomModel.ts';
import type { WriteDecision } from '../domain/WriteDecision.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { SnapshotStore } from './ports/SnapshotStore.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { WorkingTree } from './ports/WorkingTree.ts';
import type { ShellWatchResult } from './ShellWatchResult.ts';
import { PipelineRun } from '../domain/PipelineRun.ts';
import { ShellCommand } from '../domain/ShellCommand.ts';
import { GuardWrite } from './GuardWrite.ts';

const ENGINE_OWNED = (path: string): boolean => path.startsWith('.pipeline/') || path === 'ROADMAP.md';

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
        this.snapshots.save(toolUseId, this.tree.snapshot());
        return null;
    }

    public after(toolUseId: string, command: string): ShellWatchResult {
        const before = this.snapshots.take(toolUseId);
        if (before === null) {
            return { unchecked: true, refused: [], violations: [] };
        }
        const after = this.tree.snapshot();
        const engineOnly = new ShellCommand(command).isEngineOnly();
        const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
            .filter((path) => before[path] !== after[path])
            .filter((path) => !(engineOnly && ENGINE_OWNED(path)))
            .sort();
        const refused: Array<WriteDecision> = changed.map((path) => this.guard.execute(path)).filter((decision) => !decision.allowed);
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
