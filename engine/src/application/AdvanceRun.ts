import type { GateOutcome } from '../domain/GateOutcome.ts';
import type { PipelineRun } from '../domain/PipelineRun.ts';
import type { RoomId } from '../domain/RoomId.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { AdvanceResult } from './AdvanceResult.ts';
import type { Clock } from './ports/Clock.ts';
import type { GateRunner } from './ports/GateRunner.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { RoadmapSink } from './ports/RoadmapSink.ts';
import type { StateStore } from './ports/StateStore.ts';
import { CleanTree } from './CleanTree.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-04 / ENG-FR-15 — the only forward move.
// Not open yet → re-run RunStart. Profile changed → RunStart + every earlier gate again before this room's gate.
// Open violations (HK-FR-05) → stop. Then: open parked items → stop; gate, then documentation pass, both GatePassed → next room.
// On the way back from an Escape it keeps going, re-running every gate up to the room that was left.
export class AdvanceRun {
    private readonly runs: RunRepository;
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly gates: GateRunner;
    private readonly clock: Clock;
    private readonly roadmap: RoadmapSink;
    private readonly profiles: ProfileSource;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, gates: GateRunner, clock: Clock, roadmap: RoadmapSink, profiles: ProfileSource) {
        this.git = git;
        this.runs = new RunRepository(store, git, model);
        this.model = model;
        this.gates = gates;
        this.clock = clock;
        this.roadmap = roadmap;
        this.profiles = profiles;
    }

    public execute(): AdvanceResult {
        const run = this.runs.current();
        const from = run.room;
        const outcomes: Array<GateOutcome> = [];
        // HK-FR-05 — an open violation keeps the run where it is; only the human resolves it.
        const violations = run.openViolations();
        if (violations.length > 0) {
            const blocked: GateOutcome = { gate: 'violations', room: run.room, verdict: 'GateFailed', summary: `the human resolves first: ${violations.map((violation) => `${violation.id} ${violation.path}`).join(', ')}` };
            outcomes.push(blocked);
            return this.finish(run, from, outcomes, false);
        }
        new CleanTree(this.git).require('advance');
        const fingerprint = this.profiles.load().fingerprint;
        if (!run.opened) {
            const opened = this.runStart(run, fingerprint, outcomes);
            return this.finish(run, from, outcomes, opened);
        }
        if (fingerprint !== run.profileFingerprint && !this.recheckForProfile(run, fingerprint, outcomes)) {
            return this.finish(run, from, outcomes, false);
        }
        let keepGoing = true;
        let moved = false;
        while (keepGoing) {
            if (!this.passRoom(run, run.room, outcomes, true)) {
                break;
            }
            keepGoing = run.enterNextRoom(this.clock.now(), this.git.head());
            moved = true;
            this.flushLeftoversOnFinal(run);
        }
        return this.finish(run, from, outcomes, moved);
    }

    private runStart(run: PipelineRun, fingerprint: string, outcomes: Array<GateOutcome>): boolean {
        const outcome = this.gates.runRunStart(run.snapshot());
        outcomes.push(outcome);
        return run.recordRunStart(outcome, fingerprint, this.clock.now(), this.git.head());
    }

    // ENG-FR-15 — a changed profile re-resolves the rules: RunStart, then every gate the run already passed.
    private recheckForProfile(run: PipelineRun, fingerprint: string, outcomes: Array<GateOutcome>): boolean {
        if (!this.runStart(run, fingerprint, outcomes)) {
            return false;
        }
        const earlier = run.ladder.slice(0, run.ladder.indexOf(run.room));
        for (const room of earlier) {
            if (!this.passRoom(run, room, outcomes, false)) {
                return false;
            }
        }
        run.acceptProfile(fingerprint, this.clock.now());
        return true;
    }

    private passRoom(run: PipelineRun, room: RoomId, outcomes: Array<GateOutcome>, current: boolean): boolean {
        // ENG-FR-08 — open parked items fail the current room before its gate is run.
        const open = current ? run.openParkedFor(room) : [];
        if (open.length > 0) {
            const blocked: GateOutcome = { gate: 'parked', room, verdict: 'GateFailed', summary: `take or drop first: ${open.map((item) => item.id).join(', ')}` };
            outcomes.push(blocked);
            run.recordGate(blocked, 'gate', this.clock.now());
            return false;
        }
        const gate = this.gates.runGate(run.snapshot(), room);
        outcomes.push(gate);
        run.recordGate(gate, 'gate', this.clock.now());
        if (gate.verdict !== 'GatePassed') {
            return false;
        }
        if (this.model.isPass(room)) {
            return true;
        }
        const documentation = this.gates.runDocumentationPass(run.snapshot(), room, this.model.documentationIsFullAfter(room));
        outcomes.push(documentation);
        run.recordGate(documentation, 'documentation', this.clock.now());
        return documentation.verdict === 'GatePassed';
    }

    private flushLeftoversOnFinal(run: PipelineRun): void {
        if (run.completed || !this.model.isPass(run.room)) {
            return;
        }
        const leftovers = run.moveLeftoversToRoadmap(this.clock.now());
        if (leftovers.length > 0) {
            this.roadmap.append(run.snapshot().branch, leftovers);
        }
    }

    private finish(run: PipelineRun, from: RoomId, outcomes: ReadonlyArray<GateOutcome>, moved: boolean): AdvanceResult {
        this.runs.save(run);
        return { moved, from, to: run.room, completed: run.completed, outcomes, parkedHere: run.openParkedFor(run.room) };
    }
}
