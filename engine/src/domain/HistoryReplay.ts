import type { HistoryEntry } from './HistoryEntry.ts';
import type { RoomId } from './RoomId.ts';
import type { RoomModel } from './RoomModel.ts';
import type { RunSnapshot } from './RunSnapshot.ts';

const MOVES: ReadonlySet<string> = new Set(['init', 'open', 'advance', 'escape', 'complete']);
const PASSED = 'GatePassed';

// CI-FR-08 (TS-09) — the committed history is replayed through the room model: the run opened on a passed RunStart,
// every forward move followed a passed gate and documentation pass of the room it left, every escape went backward,
// the run completed on a passed Final check, and the state it ends in is the state that was committed.
export class HistoryReplay {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    public problems(run: RunSnapshot): Array<string> {
        const problems: Array<string> = [];
        const ladder = run.ladder;
        let room: RoomId | null = null;
        let opened = false;
        let completed = false;
        let runStart = false;
        let gate = false;
        let documentation = false;
        const enter = (next: RoomId): void => {
            room = next;
            gate = false;
            documentation = false;
        };
        for (const entry of run.history) {
            if (MOVES.has(entry.event) && (typeof entry.head !== 'string' || entry.room === undefined)) {
                problems.push(`${entry.event} at ${entry.at} is a move without a commit mark (recorded before G7?)`);
            }
            const verdict = entry.detail.split(' · ').pop();
            switch (entry.event) {
                case 'init':
                    if (entry.room !== undefined && entry.room !== ladder[0]) {
                        problems.push(`the run began in ${this.model.title(entry.room)}, not in its entry room`);
                    }
                    enter(ladder[0] as RoomId);
                    break;
                case 'runStart':
                    runStart = verdict === PASSED;
                    break;
                case 'gate':
                    if (room !== null && this.titleOf(entry) === this.model.title(room)) {
                        gate = verdict === PASSED;
                        documentation = false;
                    }
                    break;
                case 'documentation':
                    if (room !== null && this.titleOf(entry) === this.model.title(room)) {
                        documentation = verdict === PASSED;
                    }
                    break;
                case 'open':
                    if (!runStart) {
                        problems.push('the run opened without a passed RunStart');
                    }
                    opened = true;
                    break;
                case 'advance':
                    problems.push(...this.advance(entry, room, ladder, opened, gate, documentation));
                    if (entry.room !== undefined) {
                        enter(entry.room);
                    }
                    break;
                case 'escape':
                    if (room !== null && entry.room !== undefined && (!ladder.includes(entry.room) || ladder.indexOf(entry.room) >= ladder.indexOf(room))) {
                        problems.push(`escape to ${this.model.title(entry.room)} is not backward from ${this.model.title(room)}`);
                    }
                    if (entry.room !== undefined) {
                        enter(entry.room);
                    }
                    break;
                case 'complete':
                    if (room !== ladder[ladder.length - 1] || !gate) {
                        problems.push('completed without a passed Final check in the last room');
                    }
                    completed = true;
                    break;
                default:
                    break;
            }
        }
        if (completed !== run.completed) {
            problems.push(run.completed ? 'the state says completed, the history does not' : 'the history completed, the state does not');
        }
        if (opened !== run.opened || room !== run.room) {
            problems.push(`the history ends in ${room === null ? 'no room' : this.model.title(room)}${opened ? '' : ' (not open)'}, the state says ${this.model.title(run.room)}`);
        }
        return problems;
    }

    private advance(entry: HistoryEntry, room: RoomId | null, ladder: ReadonlyArray<RoomId>, opened: boolean, gate: boolean, documentation: boolean): Array<string> {
        if (room === null || entry.room === undefined) {
            return [];
        }
        const problems: Array<string> = [];
        if (!opened) {
            problems.push(`advanced into ${this.model.title(entry.room)} before the run opened`);
        }
        if (ladder[ladder.indexOf(room) + 1] !== entry.room) {
            problems.push(`advance to ${this.model.title(entry.room)} skips the ladder (from ${this.model.title(room)})`);
        }
        if (!gate || !documentation) {
            problems.push(`entered ${this.model.title(entry.room)} without a passed gate and documentation pass in ${this.model.title(room)}`);
        }
        return problems;
    }

    private titleOf(entry: HistoryEntry): string {
        const parts = entry.detail.split(' · ');
        parts.pop();
        return parts.join(' · ');
    }
}
