import type { RoomId } from '../domain/RoomId.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { StatusView } from './StatusView.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-06 — the re-entry data: room, pending return, parked items, and what the room's last gate left open.
export class ShowStatus {
    private readonly runs: RunRepository;
    private readonly model: RoomModel;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel) {
        this.runs = new RunRepository(store, git, model);
        this.model = model;
    }

    public execute(): StatusView {
        const run = this.runs.current();
        const state = run.snapshot();
        const openEscape = [...state.escapes].reverse().find((escape) => escape.returnedOn === null);
        return {
            branch: state.branch,
            branchType: state.branchType,
            ladder: state.ladder,
            room: state.room,
            mode: state.mode,
            slice: state.slice,
            roomEnteredAt: state.roomEnteredAt,
            completed: state.completed,
            opened: state.opened,
            pendingReturn: state.returnTo !== null && openEscape !== undefined ? { escapeId: openEscape.id, to: openEscape.to, reason: openEscape.reason, returnTo: state.returnTo } : null,
            parked: run.openParkedFor(state.room).map((item) => `${item.id} "${item.item}"`),
            open: [...state.gates].reverse().find((record) => record.room === state.room && record.kind === 'gate')?.openItems ?? [],
            lastGate: state.gates[state.gates.length - 1] ?? null,
            violations: run.openViolations().map((violation) => `${violation.id} ${violation.path}`),
            drift: run.driftCount(),
            due: this.due(state.room, state.branch, state.opened && !state.completed),
        };
    }

    // G2 — the fragments each workspace must leave created or changed in this room; at Final, the reconciliation record.
    private due(room: RoomId, branch: string, inRoom: boolean): ReadonlyArray<string> {
        if (!inRoom) {
            return [];
        }
        if (this.model.isPass(room)) {
            const stage = this.model.stageOfMilestone(this.model.passGate('documentation').milestone);
            return [`.pipeline/evidence/${branch.replaceAll('/', '--')}/${stage}/reconciliation.md (DM-06)`];
        }
        return this.model.dueFragments(room).map((entry) => entry.split('|').join(' or '));
    }
}
