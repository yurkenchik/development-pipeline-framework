import type { UpgradeBranchCheck } from './CheckUpgradeBranch.ts';
import type { CiCheck } from '../domain/CiCheck.ts';
import type { CiResult } from '../domain/CiResult.ts';
import type { GateOutcome } from '../domain/GateOutcome.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';
import type { HistoryChecks } from './HistoryChecks.ts';
import type { GateRunner } from './ports/GateRunner.ts';
import type { GeneratedFiles } from './ports/GeneratedFiles.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

const PROTECTED_BRANCH = 'protected-branch';
const UNKNOWN_BRANCH_TYPE = 'unknown-branch-type';
const FINAL_ROOM = 'final';
// A release tag (v1.2.0, 1.2.0-rc.1) or a commit SHA (7–40 hex).
const PINNED = /^(?:v?\d+\.\d+\.\d+(?:[-+][\w.]+)?|[0-9a-f]{7,40})$/;

// CI-FR-01..04 — `pipeline ci`: the verdict CI enforces on a branch (Layer 2, the authority).
// Recorded verdicts are never taken as proof: RunStart and the Final check are re-run on the committed tree (CI-BR-02).
// Errors propagate — the command line turns them into exit 2, never into a pass (CI-BR-04).
export class CheckBranch {
    private readonly store: StateStore;
    private readonly model: RoomModel;
    private readonly gates: GateRunner;
    private readonly generated: GeneratedFiles;
    private readonly history: HistoryChecks;
    private readonly profiles: ProfileSource;
    private readonly upgrades: UpgradeBranchCheck | null;

    public constructor(store: StateStore, model: RoomModel, gates: GateRunner, generated: GeneratedFiles, history: HistoryChecks, profiles: ProfileSource, upgrades: UpgradeBranchCheck | null = null) {
        this.upgrades = upgrades;
        this.store = store;
        this.model = model;
        this.gates = gates;
        this.generated = generated;
        this.history = history;
        this.profiles = profiles;
    }

    // CI-FR-11 — inProgress (pre-push): a run not at Final is not a failure; its history is checked, the gates wait for Final.
    public execute(branch: string, inProgress = false): CiResult {
        // CI-FR-02 — main / development only receive merged, already-checked branches.
        const refusal = this.branchRefusal(branch);
        if (refusal === PROTECTED_BRANCH) {
            return { branch, verdict: 'GatePassed', skipped: true, checks: [{ name: 'Run state', verdict: 'GatePassed', summary: `${branch} is a protected branch — nothing to check` }] };
        }
        if (refusal !== null) {
            return this.result(branch, [this.failed('Run state', refusal)]);
        }
        const run = this.store.load(branch);
        if (run === null) {
            // DST-FR-10 — an infra/ branch that only upgrades the framework needs no run; its wiring is still checked.
            const upgrade = this.upgrades?.execute(branch, this.profiles.load().baseBranch) ?? null;
            if (upgrade !== null && 'summary' in upgrade) {
                return this.result(branch, [{ name: 'Run state', verdict: 'GatePassed', summary: upgrade.summary }, this.generatedFiles(), this.frameworkRef()]);
            }
            const why = upgrade === null ? '' : `, and not an upgrade-only branch: ${upgrade.problems.join('; ')}`;
            return this.result(branch, [this.failed('Run state', `run state not committed: no .pipeline/state for '${branch}'${why}`)]);
        }
        // CI-FR-02 / OP-C4 — the run stays at Final until the merge is finalized.
        if (!run.completed && !inProgress) {
            return this.result(branch, [this.failed('Run state', `the run is in ${this.model.title(run.room)}, not at Final`)]);
        }
        if (!run.completed) {
            return this.result(branch, [
                { name: 'Run state', verdict: 'GatePassed', summary: `in ${this.model.title(run.room)} — RunStart and Final are re-checked once the run is at Final` },
                this.violations(run),
                ...this.history.execute(run, this.profiles.load()),
                this.generatedFiles(),
                this.frameworkRef(),
            ]);
        }
        return this.result(branch, [
            { name: 'Run state', verdict: 'GatePassed', summary: 'committed, at Final' },
            this.violations(run),
            // CI-FR-05..10 — what only the branch's history shows.
            ...this.history.execute(run, this.profiles.load()),
            this.fromGate('RunStart', this.gates.runRunStart(run)),
            // CI-FR-03 — the Final check re-runs every gate of the ladder and the full documentation pass.
            this.fromGate('Final', this.gates.runGate(run, FINAL_ROOM)),
            this.generatedFiles(),
            this.frameworkRef(),
        ]);
    }

    // CI-FR-12 (OP-C5) — CI fetches the framework at this ref; a moving branch would make the verdict drift.
    private frameworkRef(): CiCheck {
        const pinned = this.profiles.load().frameworkRef ?? null;
        if (pinned === null) {
            return this.failed('Framework ref', 'no Framework ref in pipeline.profile §1 (`<repository>` @ `<tag or commit>`) — CI cannot fetch the framework');
        }
        if (!PINNED.test(pinned.ref)) {
            return this.failed('Framework ref', `'${pinned.ref}' is not pinned — use a release tag (v1.2.0) or a commit SHA`);
        }
        return { name: 'Framework ref', verdict: 'GatePassed', summary: `${pinned.repository} @ ${pinned.ref}` };
    }

    private branchRefusal(branch: string): string | null {
        try {
            this.model.branchTypeOf(branch);
            return null;
        } catch (error: unknown) {
            if (error instanceof PipelineRefusal && error.code === PROTECTED_BRANCH) {
                return PROTECTED_BRANCH;
            }
            if (error instanceof PipelineRefusal && error.code === UNKNOWN_BRANCH_TYPE) {
                return error.message;
            }
            throw error;
        }
    }

    // CI-FR-03 — an open violation is something left open.
    private violations(run: RunSnapshot): CiCheck {
        const open = run.violations.filter((violation) => violation.status === 'open');
        return open.length === 0
            ? { name: 'Violations', verdict: 'GatePassed', summary: 'none open' }
            : this.failed('Violations', `open: ${open.map((violation) => `${violation.id} (${violation.path})`).join(', ')}`);
    }

    // CI-FR-03 — GatePassed and TradeOffApplied pass; NeedsConsideration is something left open, so it fails here.
    private fromGate(name: string, outcome: GateOutcome): CiCheck {
        const passed = outcome.verdict === 'GatePassed' || outcome.verdict === 'TradeOffApplied';
        const open = outcome.openItems !== undefined && outcome.openItems.length > 0 ? ` · open: ${outcome.openItems.join(', ')}` : '';
        const check: CiCheck = { name, verdict: passed ? outcome.verdict : 'GateFailed', summary: `${outcome.summary}${open}` };
        return outcome.report === undefined ? check : { ...check, report: outcome.report };
    }

    // CI-FR-04
    private generatedFiles(): CiCheck {
        const problems = this.generated.problems();
        return problems.length === 0
            ? { name: 'Generated files', verdict: 'GatePassed', summary: 'current' }
            : this.failed('Generated files', problems.join('; '));
    }

    private failed(name: string, summary: string): CiCheck {
        return { name, verdict: 'GateFailed', summary };
    }

    private result(branch: string, checks: ReadonlyArray<CiCheck>): CiResult {
        const passed = checks.every((check) => check.verdict !== 'GateFailed');
        return { branch, verdict: passed ? 'GatePassed' : 'GateFailed', skipped: false, checks };
    }
}
