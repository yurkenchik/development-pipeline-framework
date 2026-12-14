import type { CoverageSet } from './CoverageSet.ts';
import type { EscapeRecord } from './EscapeRecord.ts';
import type { GateOutcome } from './GateOutcome.ts';
import type { GateRecord } from './GateRecord.ts';
import type { HistoryEntry } from './HistoryEntry.ts';
import type { LadderOverride } from './LadderOverride.ts';
import type { ParkedItem } from './ParkedItem.ts';
import type { ParkTarget } from './ParkTarget.ts';
import type { RoomId } from './RoomId.ts';
import type { RoomModel } from './RoomModel.ts';
import type { RunSnapshot } from './RunSnapshot.ts';
import type { SliceRecord } from './SliceRecord.ts';
import type { TestCapture } from './TestCapture.ts';
import type { TestingMode } from './TestingMode.ts';
import type { Violation } from './Violation.ts';
import { PipelineRefusal } from './PipelineRefusal.ts';

// ENG-BR-02 — the run aggregate. The current room changes only through enterNextRoom (after a passed gate)
// and escapeTo (backward, with a reason). There is deliberately no other mutator of the room.
export class PipelineRun {
    private state: RunSnapshot;
    private readonly model: RoomModel;

    private constructor(state: RunSnapshot, model: RoomModel) {
        this.state = state;
        this.model = model;
    }

    // ENG-FR-01 — the branch type picks the ladder and the entry room; an override needs a reason and a valid ladder.
    public static start(branch: string, model: RoomModel, now: string, override: LadderOverride | null, head: string | null = null): PipelineRun {
        const branchType = model.branchTypeOf(branch);
        const ladder = override === null ? model.ladderOf(branchType) : PipelineRun.validatedOverride(override, model);
        const entry = ladder[0] as RoomId;
        const mode = model.entryModeOf(branchType) ?? model.defaultMode(entry);
        return new PipelineRun({
            schemaVersion: 1,
            branch,
            branchType,
            ladder: [...ladder],
            ladderOverrideReason: override === null ? null : override.reason.trim(),
            room: entry,
            mode: model.hasModes(entry) ? mode : null,
            slice: null,
            startedAt: now,
            roomEnteredAt: now,
            completed: false,
            opened: false,
            profileFingerprint: null,
            returnTo: null,
            escapes: [],
            gates: [],
            parked: [],
            slices: [],
            violations: [],
            alignments: [],
            history: [{ at: now, event: 'init', detail: `entered ${model.title(entry)} as a ${branchType} branch`, head, room: entry }],
        }, model);
    }

    public static restore(snapshot: RunSnapshot, model: RoomModel): PipelineRun {
        const state = structuredClone(snapshot);
        return new PipelineRun({ ...state, parked: state.parked ?? [], slices: state.slices ?? [], violations: state.violations ?? [], alignments: state.alignments ?? [], opened: state.opened ?? true, profileFingerprint: state.profileFingerprint ?? null }, model);
    }

    public get room(): RoomId {
        return this.state.room;
    }

    public get mode(): TestingMode | null {
        return this.state.mode;
    }

    public get ladder(): ReadonlyArray<RoomId> {
        return this.state.ladder;
    }

    public get completed(): boolean {
        return this.state.completed;
    }

    public get opened(): boolean {
        return this.state.opened;
    }

    public get profileFingerprint(): string | null {
        return this.state.profileFingerprint;
    }

    public get returnTo(): RoomId | null {
        return this.state.returnTo;
    }

    public snapshot(): RunSnapshot {
        return structuredClone(this.state);
    }

    // ENG-FR-04 — every gate and documentation outcome is kept in the gate history.
    public recordGate(outcome: GateOutcome, kind: 'gate' | 'documentation' | 'runStart', now: string): void {
        const record: GateRecord = { ...outcome, kind, at: now };
        const where = kind === 'runStart' ? 'Run start' : this.model.title(outcome.room);
        this.state = {
            ...this.state,
            gates: [...this.state.gates, record],
            history: [...this.state.history, this.entry(now, kind, `${where} · ${outcome.verdict}`)],
        };
    }

    // ENG-FR-04 — called only by advance, after the room's gate and documentation pass are GatePassed.
    // Returns true when the run is still re-running gates on the way back from an Escape.
    public enterNextRoom(now: string, head: string | null = null): boolean {
        this.refuseIfComplete();
        const index = this.ladder.indexOf(this.room);
        const next = this.ladder[index + 1];
        if (next === undefined) {
            this.state = { ...this.state, completed: true, history: [...this.state.history, this.move(now, 'complete', 'final check passed', head, this.room)] };
            return false;
        }
        const returnTo = this.state.returnTo;
        const arrivedBack = returnTo !== null && next === returnTo;
        this.state = {
            ...this.state,
            room: next,
            mode: this.modeOnEntering(next, arrivedBack),
            roomEnteredAt: now,
            returnTo: arrivedBack ? null : returnTo,
            escapes: arrivedBack ? this.state.escapes.map((escape) => escape.returnedOn === null ? { ...escape, returnedOn: now } : escape) : this.state.escapes,
            history: [...this.state.history, this.move(now, 'advance', `entered ${this.model.title(next)}${arrivedBack ? ' (returned from Escape)' : ''}`, head, next)],
        };
        return returnTo !== null && !arrivedBack;
    }

    // ENG-FR-05 — backward only, inside the ladder, with a reason; the furthest room left stays the return point.
    public escapeTo(target: string, reason: string, trigger: string | null, now: string, head: string | null = null): EscapeRecord {
        this.refuseIfComplete();
        this.refuseIfNotOpen();
        if (!this.model.hasRoom(target) || !this.ladder.includes(target)) {
            throw new PipelineRefusal('escape-off-ladder', `'${target}' is not a room on this branch's ladder (${this.ladder.join(' → ')}).`);
        }
        if (this.ladder.indexOf(target) >= this.ladder.indexOf(this.room)) {
            throw new PipelineRefusal('escape-not-backward', `Escape only goes backward. The only way forward from ${this.model.title(this.room)} is a passed gate.`);
        }
        if (reason.trim().length === 0) {
            throw new PipelineRefusal('escape-needs-reason', 'An Escape needs a reason.');
        }
        const record: EscapeRecord = {
            id: `ESC-${String(this.state.escapes.length + 1).padStart(3, '0')}`,
            date: now,
            from: this.room,
            to: target,
            reason: reason.trim(),
            trigger,
            modeAtEscape: this.mode,
            returnedOn: null,
        };
        this.state = {
            ...this.state,
            room: target,
            mode: this.model.hasModes(target) ? this.model.defaultMode(target) : null,
            roomEnteredAt: now,
            returnTo: this.furthestReturnPoint(this.room),
            escapes: [...this.state.escapes, record],
            history: [...this.state.history, this.move(now, 'escape', `${record.id} ${this.model.title(record.from)} → ${this.model.title(target)}: ${record.reason}`, head, target)],
        };
        return record;
    }

    // ENG-FR-07 — forward only: a later room (on or off this ladder) or the roadmap. The current or an earlier room is an Escape candidate.
    public park(item: string, belongsTo: string, raisedBy: string, now: string): ParkedItem {
        this.refuseIfComplete();
        this.refuseIfNotOpen();
        if (item.trim().length === 0) {
            throw new PipelineRefusal('park-needs-item', 'Say what is being parked.');
        }
        const target = this.parkTarget(belongsTo);
        if (target !== 'roadmap' && this.ladder.includes(target) && this.ladder.indexOf(target) <= this.ladder.indexOf(this.room)) {
            throw new PipelineRefusal('park-not-forward', `${this.model.title(target)} is the current or an earlier room — a gap there is an Escape candidate, not a park.`);
        }
        const parked: ParkedItem = {
            id: `PARK-${String(this.state.parked.length + 1).padStart(3, '0')}`,
            raisedIn: this.room,
            belongsTo: target,
            item: item.trim(),
            raisedBy,
            date: now,
            status: 'parked',
            resolution: null,
            resolvedOn: null,
        };
        this.state = { ...this.state, parked: [...this.state.parked, parked], history: [...this.state.history, this.entry(now, 'park', `${parked.id} for ${this.targetTitle(target)}: ${parked.item}`)] };
        return parked;
    }

    // HK-FR-05 — Bash writes the room refuses, recorded as VIO-NNN. They keep advance refused until the human resolves them.
    public recordViolations(refused: ReadonlyArray<{ readonly path: string; readonly reason: string }>, command: string, now: string): ReadonlyArray<Violation> {
        const recorded = refused.map((change, offset): Violation => ({
            id: `VIO-${String(this.state.violations.length + offset + 1).padStart(3, '0')}`,
            at: now,
            path: change.path,
            room: this.room,
            mode: this.state.mode,
            command,
            reason: change.reason,
            status: 'open',
            resolution: null,
            resolvedOn: null,
        }));
        if (recorded.length === 0) {
            return [];
        }
        this.state = {
            ...this.state,
            violations: [...this.state.violations, ...recorded],
            history: [...this.state.history, this.entry(now, 'violation', recorded.map((violation) => `${violation.id} ${violation.path}`).join(', '))],
        };
        return recorded;
    }

    // HK-FR-05 — the human restored or accepted the change; the reason is kept.
    public resolveViolation(id: string, reason: string, now: string): Violation {
        if (reason.trim().length === 0) {
            throw new PipelineRefusal('resolve-needs-reason', 'A violation is resolved only with a reason.');
        }
        const found = this.state.violations.find((violation) => violation.id === id);
        if (found === undefined) {
            throw new PipelineRefusal('unknown-violation', `No violation ${id}.`);
        }
        if (found.status !== 'open') {
            throw new PipelineRefusal('violation-already-resolved', `${id} is already resolved.`);
        }
        const resolved: Violation = { ...found, status: 'resolved', resolution: reason.trim(), resolvedOn: now };
        this.state = {
            ...this.state,
            violations: this.state.violations.map((violation) => violation.id === id ? resolved : violation),
            history: [...this.state.history, this.entry(now, 'violation-resolve', `${id}: ${resolved.resolution}`)],
        };
        return resolved;
    }

    // HK-FR-08 / FW-DEC-29 — a drift flag is logged in the history only: it never moves the run and never blocks.
    public recordDrift(summary: string, belongs: string, now: string): RoomId {
        if (summary.trim().length === 0) {
            throw new PipelineRefusal('drift-needs-summary', 'Say what drifted: pipeline drift "<summary>" --belongs <room>.');
        }
        if (!this.model.hasRoom(belongs) || this.model.isPass(belongs)) {
            throw new PipelineRefusal('drift-unknown-room', `--belongs takes a room (${this.model.roomIds().filter((room) => !this.model.isPass(room)).join(', ')}) — not '${belongs}'.`);
        }
        this.state = { ...this.state, history: [...this.state.history, this.entry(now, 'drift', `${summary.trim()} → belongs in ${this.model.title(belongs)}`)] };
        return belongs;
    }

    public driftCount(): number {
        return this.state.history.filter((entry) => entry.event === 'drift').length;
    }

    public openViolations(): ReadonlyArray<Violation> {
        return this.state.violations.filter((violation) => violation.status === 'open');
    }

    // ENG-FR-08 — taken into the current room's work.
    public takeParked(id: string, now: string): ParkedItem {
        return this.resolveParked(id, 'taken', null, now);
    }

    // ENG-FR-08 — dropped, never without a reason.
    public dropParked(id: string, reason: string, now: string): ParkedItem {
        if (reason.trim().length === 0) {
            throw new PipelineRefusal('park-drop-needs-reason', 'A parked item is dropped only with a reason.');
        }
        return this.resolveParked(id, 'dropped', reason.trim(), now);
    }

    // ENG-FR-08 — the items that must be taken or dropped before this room's gate can pass.
    public openParkedFor(room: RoomId): ReadonlyArray<ParkedItem> {
        return this.state.parked.filter((item) => item.status === 'parked' && item.belongsTo === room);
    }

    // ENG-FR-08 — at Final: roadmap items and items for rooms outside this ladder leave the run for ROADMAP.md.
    public moveLeftoversToRoadmap(now: string): ReadonlyArray<ParkedItem> {
        const isLeftover = (item: ParkedItem): boolean => item.status === 'parked' && (item.belongsTo === 'roadmap' || !this.ladder.includes(item.belongsTo));
        const leftovers = this.state.parked.filter(isLeftover).map((item): ParkedItem => ({ ...item, status: 'roadmap', resolution: 'moved to ROADMAP.md', resolvedOn: now }));
        if (leftovers.length === 0) {
            return [];
        }
        this.state = {
            ...this.state,
            parked: this.state.parked.map((item) => leftovers.find((moved) => moved.id === item.id) ?? item),
            history: [...this.state.history, this.entry(now, 'roadmap', `${leftovers.map((item) => item.id).join(', ')} moved to ROADMAP.md`)],
        };
        return leftovers;
    }

    private resolveParked(id: string, status: 'taken' | 'dropped', resolution: string | null, now: string): ParkedItem {
        this.refuseIfComplete();
        const found = this.state.parked.find((item) => item.id === id);
        if (found === undefined) {
            throw new PipelineRefusal('park-unknown-item', `No parked item ${id}.`);
        }
        if (found.status !== 'parked') {
            throw new PipelineRefusal('park-already-resolved', `${id} is already ${found.status}.`);
        }
        if (found.belongsTo !== this.room) {
            throw new PipelineRefusal('park-not-current-room', `${id} belongs to ${this.targetTitle(found.belongsTo)}; it is taken or dropped when that room is open.`);
        }
        const resolved: ParkedItem = { ...found, status, resolution, resolvedOn: now };
        this.state = {
            ...this.state,
            parked: this.state.parked.map((item) => item.id === id ? resolved : item),
            history: [...this.state.history, this.entry(now, `park-${status === 'taken' ? 'take' : 'drop'}`, `${id}${resolution === null ? '' : `: ${resolution}`}`)],
        };
        return resolved;
    }

    private parkTarget(belongsTo: string): ParkTarget {
        if (belongsTo === 'roadmap') {
            return 'roadmap';
        }
        if (!this.model.hasRoom(belongsTo) || this.model.isPass(belongsTo)) {
            throw new PipelineRefusal('park-unknown-target', `Park for a room (${this.model.roomIds().filter((room) => !this.model.isPass(room)).join(', ')}) or 'roadmap' — not '${belongsTo}'.`);
        }
        return belongsTo;
    }

    private targetTitle(target: ParkTarget): string {
        return target === 'roadmap' ? 'the roadmap' : this.model.title(target);
    }

    // ENG-FR-15 — RunStart passed → the entry room opens (once) and the profile it passed on is remembered.
    public recordRunStart(outcome: GateOutcome, fingerprint: string, now: string, head: string | null = null): boolean {
        this.recordGate(outcome, 'runStart', now);
        if (outcome.verdict !== 'GatePassed') {
            return false;
        }
        const opening = !this.state.opened;
        this.state = {
            ...this.state,
            opened: true,
            profileFingerprint: opening ? fingerprint : this.state.profileFingerprint,
            roomEnteredAt: opening ? now : this.state.roomEnteredAt,
            history: opening ? [...this.state.history, this.move(now, 'open', `RunStart passed — ${this.model.title(this.room)} is open`, head, this.room)] : this.state.history,
        };
        return true;
    }

    // ENG-FR-15 — a changed profile is accepted only after RunStart and every earlier gate re-ran green.
    public acceptProfile(fingerprint: string, now: string): void {
        this.state = { ...this.state, profileFingerprint: fingerprint, history: [...this.state.history, this.entry(now, 'profile', 'changed profile accepted after re-running RunStart and the passed gates')] };
    }

    public get slice(): SliceRecord | null {
        return this.state.slices.find((slice) => slice.id === this.state.slice) ?? null;
    }

    // ENG-FR-16 — one slice (one requirement, FW-DEC-17) at a time, in Testing.
    public startSlice(id: string, requirementHash: string | null, now: string): SliceRecord {
        this.refuseIfComplete();
        this.refuseOutsideTesting();
        if (this.state.slice !== null) {
            throw new PipelineRefusal('slice-already-open', `Slice ${this.state.slice} is open; finish it first (one requirement at a time, FW-DEC-17).`);
        }
        const slice: SliceRecord = { id, startedAt: now, requirementHash, redRunId: null, redTestHash: null, greenRunId: null, fullRunId: null, doneAt: null, reproImpossible: false };
        const mode = this.mode === 'red' ? 'red' : 'blue';
        this.state = { ...this.state, slice: id, mode, slices: [...this.state.slices, slice], history: [...this.state.history, this.entry(now, 'slice', `${id} opened in ${mode}`)] };
        return slice;
    }

    // ENG-FR-16 / ENG-FR-17 / ENG-FR-10 — the mode moves only on a captured run (ENG-FR-16 table).
    public recordCapture(capture: TestCapture, now: string): string {
        this.refuseOutsideTesting();
        if (this.mode === 'alignment') {
            if (capture.fullPassed !== true) {
                return 'full suite not green — alignment continues';
            }
            // VAL-FR-09 · TS-04 — the pass closes on this green run, with the coverage set it ended on.
            this.state = { ...this.state, alignments: this.state.alignments.map((pass) => (pass.endedAt === null
                ? { ...pass, endedAt: now, endRunId: capture.fullRunId, after: capture.coverage } : pass)) };
            return this.setMode('blue', now, 'alignment ended on a green full suite');
        }
        const slice = this.slice;
        if (slice === null) {
            throw new PipelineRefusal('no-open-slice', "No open slice. Run 'pipeline slice start <requirement-id>' first.");
        }
        if (capture.requirementHash !== slice.requirementHash) {
            this.updateSlice({ ...slice, requirementHash: capture.requirementHash, redRunId: null, redTestHash: null });
            return this.setMode('blue', now, `requirement changed for ${slice.id} — back to Blue`);
        }
        if (this.mode === 'blue' || this.mode === 'red') {
            if (capture.slicePassed === false) {
                this.updateSlice({ ...slice, redRunId: capture.sliceRunId, redTestHash: capture.sliceTestHash });
                return this.setMode('green', now, `red run ${capture.sliceRunId} recorded for ${slice.id} — Green is open`);
            }
            const firstOnFix = this.state.branchType === 'fix' && slice.redRunId === null && !slice.reproImpossible;
            if (this.mode === 'red' && firstOnFix && capture.reproImpossible) {
                this.updateSlice({ ...slice, reproImpossible: true });
                return this.setMode('green', now, `no reproduction — repro-impossible.md attested; Green is open for ${slice.id}`);
            }
            return `${slice.id} passes before implementation — not a red run; ${this.mode === 'red' ? 'fix the test, not the code' : 'the wrapper must fail first'}`;
        }
        if (slice.redTestHash !== null && capture.sliceTestHash !== slice.redTestHash) {
            this.updateSlice({ ...slice, redRunId: null, redTestHash: null });
            return this.setMode('blue', now, `a test of ${slice.id} changed in Green — back to Blue (FW-DEC-15)`);
        }
        if (capture.slicePassed === true && capture.fullPassed === true) {
            this.updateSlice({ ...slice, greenRunId: capture.sliceRunId, fullRunId: capture.fullRunId, doneAt: now });
            this.state = { ...this.state, slice: null };
            return this.setMode('blue', now, `${slice.id} done — slice and full suite green`);
        }
        return capture.slicePassed === true ? 'slice green, full suite not — stays in Green' : `${slice.id} still failing — stays in Green`;
    }

    // ENG-FR-16 — alignment starts only from green: no open slice, at least one finished.
    // VAL-FR-09 · TS-04 — the pass remembers the green run it starts from and the coverage set it may not shrink.
    public enterAlignment(now: string, before: CoverageSet): void {
        this.refuseOutsideTesting();
        if (this.state.slice !== null || this.mode !== 'blue' || !this.state.slices.some((slice) => slice.doneAt !== null)) {
            throw new PipelineRefusal('alignment-needs-green', 'Alignment starts only from green: no open slice and at least one finished slice.');
        }
        const greens = [
            ...this.state.slices.filter((slice) => slice.doneAt !== null).map((slice) => ({ at: slice.doneAt ?? '', run: slice.fullRunId })),
            ...this.state.alignments.filter((pass) => pass.endedAt !== null).map((pass) => ({ at: pass.endedAt ?? '', run: pass.endRunId })),
        ].sort((a, b) => a.at.localeCompare(b.at));
        const fromRunId = greens[greens.length - 1]?.run ?? null;
        this.state = { ...this.state, alignments: [...this.state.alignments, { startedAt: now, fromRunId, before, endedAt: null, endRunId: null, after: null }] };
        this.setMode('alignment', now, 'alignment pass started');
    }

    private updateSlice(updated: SliceRecord): void {
        this.state = { ...this.state, slices: this.state.slices.map((slice) => slice.id === updated.id && slice.doneAt === null ? updated : slice) };
    }

    private setMode(mode: TestingMode, now: string, message: string): string {
        this.state = { ...this.state, mode, history: [...this.state.history, this.entry(now, 'mode', `${mode}: ${message}`)] };
        return message;
    }

    private refuseOutsideTesting(): void {
        if (this.room !== 'testing' || !this.state.opened) {
            throw new PipelineRefusal('not-in-testing', `Slices and test runs belong to the Testing room; the run is in ${this.model.title(this.room)}.`);
        }
    }

    private refuseIfNotOpen(): void {
        if (!this.state.opened) {
            throw new PipelineRefusal('run-not-open', "ValidationRun::RunStart hasn't passed yet; no room is open. Fix the profile, then 'pipeline advance'.");
        }
    }

    private modeOnEntering(room: RoomId, arrivedBack: boolean): TestingMode | null {
        if (!this.model.hasModes(room)) {
            return null;
        }
        if (arrivedBack) {
            // ENG-FR-05 — the slice resumes in its last mode (back to Blue when its requirement changed: E5).
            const escapeFromHere = [...this.state.escapes].reverse().find((escape) => escape.returnedOn === null && escape.from === room);
            return escapeFromHere?.modeAtEscape ?? this.model.defaultMode(room);
        }
        return this.model.defaultMode(room);
    }

    private furthestReturnPoint(leaving: RoomId): RoomId {
        const current = this.state.returnTo;
        if (current === null) {
            return leaving;
        }
        return this.ladder.indexOf(current) >= this.ladder.indexOf(leaving) ? current : leaving;
    }

    private refuseIfComplete(): void {
        if (this.state.completed) {
            throw new PipelineRefusal('run-complete', `The run on '${this.state.branch}' is complete.`);
        }
    }

    private entry(at: string, event: string, detail: string): HistoryEntry {
        return { at, event, detail };
    }

    // CI-FR-14 — a room move: HEAD at the move and the room the run is in after it.
    private move(at: string, event: string, detail: string, head: string | null, room: RoomId): HistoryEntry {
        return { at, event, detail, head, room };
    }

    private static validatedOverride(override: LadderOverride, model: RoomModel): ReadonlyArray<RoomId> {
        if (override.reason.trim().length === 0) {
            throw new PipelineRefusal('override-needs-reason', 'A ladder override needs a recorded reason.');
        }
        const ladder = override.ladder;
        const order = model.roomIds();
        const unknown = ladder.filter((room) => !model.hasRoom(room));
        const inOrder = ladder.every((room, index) => index === 0 || order.indexOf(room) > order.indexOf(ladder[index - 1] as RoomId));
        if (ladder.length === 0 || ladder[ladder.length - 1] !== 'final' || unknown.length > 0 || !inOrder) {
            throw new PipelineRefusal('invalid-ladder', `A ladder must list known rooms once each, in room order, ending at 'final' (got ${ladder.join(' → ')}).`);
        }
        return ladder;
    }
}
