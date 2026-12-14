import type { GateRunner } from './ports/GateRunner.ts';
import type { RunList } from './ports/RunList.ts';
import type { CiCheck } from '../domain/CiCheck.ts';
import type { GateOutcome } from '../domain/GateOutcome.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { Verdict } from '../domain/Verdict.ts';

const FINAL_ROOM = 'final';

export interface RunAudit {
    readonly branch: string;
    readonly state: string;
    readonly verdict: Verdict;
    readonly checks: ReadonlyArray<CiCheck>;
}

export interface CheckResult {
    readonly verdict: Verdict;
    readonly runs: ReadonlyArray<RunAudit>;
}

// SKL-FR-01 (OP-S1) — `pipeline check`: every run in the tree, re-checked against the tree as it is now. A completed run
// (a merged feature) is re-checked in full, so a later change that breaks it is caught; an unfinished run up to the rooms
// it has passed; a run that never passed RunStart, RunStart only. Read-only: nothing is moved or recorded.
export class CheckAllRuns {
    private readonly runs: RunList;
    private readonly model: RoomModel;
    private readonly gates: GateRunner;

    public constructor(runs: RunList, model: RoomModel, gates: GateRunner) {
        this.runs = runs;
        this.model = model;
        this.gates = gates;
    }

    public execute(): CheckResult {
        const runs = [...this.runs.all()].sort((a, b) => a.branch.localeCompare(b.branch)).map((run) => this.audit(run));
        return { verdict: runs.every((run) => run.verdict === 'GatePassed') ? 'GatePassed' : 'GateFailed', runs };
    }

    private audit(run: RunSnapshot): RunAudit {
        const checks: Array<CiCheck> = [this.fromGate('RunStart', this.gates.runRunStart(run))];
        if (run.opened) {
            const passed = run.ladder.slice(0, Math.max(0, run.ladder.indexOf(run.room))).filter((room) => room !== FINAL_ROOM);
            passed.forEach((room, position) => {
                const title = this.model.title(room);
                checks.push(this.fromGate(title, this.gates.runGate(run, room)));
                const full = run.completed && position === passed.length - 1;
                checks.push(this.fromGate(`${title} · documentation`, this.gates.runDocumentationPass(run, room, full)));
            });
            if (run.completed) {
                checks.push(this.fromGate(this.model.title(FINAL_ROOM), this.gates.runGate(run, FINAL_ROOM)));
            }
        }
        const state = run.completed ? 'complete' : run.opened ? `in ${this.model.title(run.room)}` : 'RunStart not passed';
        return { branch: run.branch, state, verdict: checks.every((check) => check.verdict !== 'GateFailed') ? 'GatePassed' : 'GateFailed', checks };
    }

    // As in CI (CI-FR-03): GatePassed and TradeOffApplied pass; NeedsConsideration is something left open, so it fails.
    private fromGate(name: string, outcome: GateOutcome): CiCheck {
        const passed = outcome.verdict === 'GatePassed' || outcome.verdict === 'TradeOffApplied';
        const open = outcome.openItems !== undefined && outcome.openItems.length > 0 ? ` · open: ${outcome.openItems.join(', ')}` : '';
        const check: CiCheck = { name, verdict: passed ? outcome.verdict : 'GateFailed', summary: `${outcome.summary}${open}` };
        return outcome.report === undefined ? check : { ...check, report: outcome.report };
    }
}
