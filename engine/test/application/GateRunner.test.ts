import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ConstraintGateRunner } from '../../src/application/ConstraintGateRunner.ts';
import { EvaluatorRegistry } from '../../src/application/EvaluatorRegistry.ts';
import { JudgeConstraint } from '../../src/application/JudgeConstraint.ts';
import { ResolveConstraint } from '../../src/application/ResolveConstraint.ts';
import { InitRun } from '../../src/application/InitRun.ts';
import { ReportPrinter } from '../../src/application/ReportPrinter.ts';
import { PipelineRefusal } from '../../src/domain/PipelineRefusal.ts';
import type { Constraint } from '../../src/domain/Constraint.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { DEFAULT_PROFILE, FixedProfileSource } from '../support/FixedProfileSource.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { FixedClock } from '../support/FixedClock.ts';
import { FixedGitRepository } from '../support/FixedGitRepository.ts';
import { InMemoryCatalogue } from '../support/InMemoryCatalogue.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { InMemoryJudgments, InMemoryReports, InMemoryResolutions } from '../support/InMemoryVerdictStores.ts';
import { ScriptedEvaluator } from '../support/ScriptedEvaluator.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const C = (id: string, severity: Constraint['severity'], kinds: Constraint['kinds'], title = `constraint ${id}`): Constraint => ({
    id, milestone: 1, gate: 'RequirementsCompliance', severity, title, rules: ['REQ-001'], kinds, layer: '2',
});

function refusedWith(code: string): (error: unknown) => boolean {
    return (error: unknown) => error instanceof PipelineRefusal && error.code === code;
}

describe('ENG-FR-12 / 13 / 14 — the gate runner', () => {
    const model = loadRoomModel();
    let store: InMemoryStateStore;
    let git: FixedGitRepository;
    let clock: FixedClock;
    let judgments: InMemoryJudgments;
    let resolutions: InMemoryResolutions;
    let reports: InMemoryReports;
    let run: RunSnapshot;
    let profile: PipelineProfile;

    function runner(constraints: ReadonlyArray<Constraint>, registry: EvaluatorRegistry = new EvaluatorRegistry([])): ConstraintGateRunner {
        return new ConstraintGateRunner(model, new InMemoryCatalogue(constraints), registry, judgments, resolutions, reports, clock,
            (snapshot, full) => ({ hostRoot: '/host', branchSlug: snapshot.branch.replaceAll('/', '--'), run: snapshot, docsHome: 'docs', full, profile }));
    }

    beforeEach(() => {
        store = new InMemoryStateStore();
        git = new FixedGitRepository('feature/news-feed');
        clock = new FixedClock('2026-12-07T10:00:00.000Z');
        judgments = new InMemoryJudgments();
        resolutions = new InMemoryResolutions();
        reports = new InMemoryReports();
        profile = { ...DEFAULT_PROFILE };
        run = new InitRun(store, git, model, clock, new ScriptedGateRunner(), new FixedProfileSource()).execute(null);
    });

    // ENG-FR-12-UNIT-TST-01
    it('ENG-FR-12-UNIT-TST-01: a mechanical check with no validator is NeedsConsideration · validator not built', () => {
        const outcome = runner([C('RC-01', 'Blocking', ['mechanical'])]).runGate(run, 'requirements');
        const result = reports.written[0]?.results[0];
        assert.equal(result?.verdict, 'NeedsConsideration');
        assert.match(result?.detail ?? '', /validator not built/);
        assert.equal(outcome.verdict, 'NeedsConsideration');

        const built = new EvaluatorRegistry([new ScriptedEvaluator('RC-01', 'mechanical', { verdict: 'GateFailed', detail: 'REQ doc defined twice' })]);
        assert.equal(runner([C('RC-01', 'Blocking', ['mechanical'])], built).runGate(run, 'requirements').verdict, 'GateFailed');
    });

    // ENG-FR-12-UNIT-TST-02
    it('ENG-FR-12-UNIT-TST-02: evidence and attestation checks answer through their evaluator', () => {
        const registry = new EvaluatorRegistry([
            new ScriptedEvaluator('RC-06', 'evidence', { verdict: 'GatePassed', detail: 'every question has a disposition' }),
            new ScriptedEvaluator('RC-07', 'attestation', { verdict: 'GateFailed', detail: 'narration.md missing' }),
        ]);
        runner([C('RC-06', 'Blocking', ['evidence']), C('RC-07', 'Blocking', ['attestation'])], registry).runGate(run, 'requirements');
        assert.deepEqual(reports.written[0]?.results.map((result) => [result.id, result.verdict]), [['RC-06', 'GatePassed'], ['RC-07', 'GateFailed']]);
    });

    // ENG-FR-12-UNIT-TST-03
    it('ENG-FR-12-UNIT-TST-03: judgment reads the recorded judgment — none is "not judged", a concern is NeedsConsideration, never GateFailed', () => {
        const gate = runner([C('RC-05', 'Blocking', ['judgment'])]);
        gate.runGate(run, 'requirements');
        assert.match(reports.written[0]?.results[0]?.detail ?? '', /not judged/);

        const judge = new JudgeConstraint(store, git, model, new InMemoryCatalogue([C('RC-05', 'Blocking', ['judgment'])]), judgments, clock);
        judge.execute({ constraintId: 'RC-05', concern: 'NEWS-FR-04: "fast" has no threshold' });
        gate.runGate(run, 'requirements');
        assert.equal(reports.written[1]?.results[0]?.verdict, 'NeedsConsideration');
        assert.match(reports.written[1]?.results[0]?.detail ?? '', /no threshold/);

        judge.execute({ constraintId: 'RC-05', concern: null });
        gate.runGate(run, 'requirements');
        assert.equal(reports.written[2]?.results[0]?.verdict, 'GatePassed');

        const notJudgment = new JudgeConstraint(store, git, model, new InMemoryCatalogue([C('RC-01', 'Blocking', ['mechanical'])]), judgments, clock);
        assert.throws(() => notJudgment.execute({ constraintId: 'RC-01', concern: null }), refusedWith('not-a-judgment'));
    });

    // ENG-FR-12-UNIT-TST-04
    it('ENG-FR-12-UNIT-TST-04: a constraint with several kinds takes the worst of them', () => {
        const registry = new EvaluatorRegistry([new ScriptedEvaluator('RC-03', 'mechanical', { verdict: 'GatePassed', detail: 'ok' })]);
        runner([C('RC-03', 'Blocking', ['mechanical', 'judgment'])], registry).runGate(run, 'requirements');
        assert.equal(reports.written[0]?.results[0]?.verdict, 'NeedsConsideration', 'mechanical passed, judgment not recorded');
    });

    // ENG-FR-12-UNIT-TST-06
    it('ENG-FR-12-UNIT-TST-06: a mechanical signal raised for judgment (DM-04) is settled by a pass judgment made since the room opened — not by an older one, nor by a concern', () => {
        const signal = new EvaluatorRegistry([new ScriptedEvaluator('DM-04', 'mechanical', { verdict: 'NeedsConsideration', detail: 'x.md:3 "§8" has no provenance mark', forJudgment: true })]);
        const plain = new EvaluatorRegistry([new ScriptedEvaluator('DM-04', 'mechanical', { verdict: 'NeedsConsideration', detail: 'not for judgment' })]);
        const dm04 = [C('DM-04', 'Should-fix', ['mechanical', 'judgment'])];
        const judge = new JudgeConstraint(store, git, model, new InMemoryCatalogue(dm04), judgments, clock);
        const later = { ...run, roomEnteredAt: '2026-12-08T00:00:00.000Z' };

        judge.execute({ constraintId: 'DM-04', concern: null });
        assert.equal(runner(dm04, signal).runGate(run, 'requirements').verdict, 'GatePassed', 'judged in this room → settled');
        assert.equal(runner(dm04, signal).runGate(later, 'requirements').verdict, 'NeedsConsideration', 'a judgment from an earlier room does not carry over');
        assert.equal(runner(dm04, plain).runGate(run, 'requirements').verdict, 'NeedsConsideration', 'only a signal raised for judgment');

        judge.execute({ constraintId: 'DM-04', concern: '§8 holds a claim with no source' });
        const concern = runner(dm04, signal);
        assert.equal(concern.runGate(run, 'requirements').verdict, 'NeedsConsideration', 'a concern leaves it for the human');
    });

    // ENG-FR-13-UNIT-TST-01
    it('ENG-FR-13-UNIT-TST-01: the gate passes when Blocking and Should-fix pass; Hardening never gates', () => {
        const registry = new EvaluatorRegistry([
            new ScriptedEvaluator('RC-01', 'mechanical', { verdict: 'GatePassed', detail: 'ok' }),
            new ScriptedEvaluator('RC-11', 'mechanical', { verdict: 'GatePassed', detail: 'ok' }),
            new ScriptedEvaluator('RC-17', 'mechanical', { verdict: 'GateFailed', detail: 'advisory' }),
        ]);
        const outcome = runner([C('RC-01', 'Blocking', ['mechanical']), C('RC-11', 'Should-fix', ['mechanical']), C('RC-17', 'Hardening', ['mechanical'])], registry)
            .runGate(run, 'requirements');
        assert.equal(outcome.verdict, 'GatePassed');
    });

    // ENG-FR-13-UNIT-TST-02
    it('ENG-FR-13-UNIT-TST-02: an open NeedsConsideration holds the gate until the human resolves it', () => {
        const constraints = [C('RC-05', 'Blocking', ['judgment'])];
        const gate = runner(constraints);
        const before = gate.runGate(run, 'requirements');
        assert.equal(before.verdict, 'NeedsConsideration');
        assert.deepEqual(before.openItems, ['RC-05']);

        new ResolveConstraint(store, git, model, new InMemoryCatalogue(constraints), gate, resolutions, clock)
            .execute({ constraintId: 'RC-05', as: 'passed', reason: 'thresholds are in NEWS-FR-04 already' });
        const after = gate.runGate(run, 'requirements');
        assert.equal(after.verdict, 'GatePassed');
        assert.equal(reports.written[1]?.results[0]?.verdict, 'GatePassed');
        assert.match(reports.written[1]?.results[0]?.detail ?? '', /resolved by the human/);
    });

    // ENG-FR-13-UNIT-TST-03
    it('ENG-FR-13-UNIT-TST-03: a Should-fix GateFailed may be traded off, with a reason, and then passes as TradeOffApplied', () => {
        const constraints = [C('RC-11', 'Should-fix', ['mechanical'])];
        const registry = new EvaluatorRegistry([new ScriptedEvaluator('RC-11', 'mechanical', { verdict: 'GateFailed', detail: 'ledger row missing' })]);
        const gate = runner(constraints, registry);
        assert.equal(gate.runGate(run, 'requirements').verdict, 'GateFailed');
        new ResolveConstraint(store, git, model, new InMemoryCatalogue(constraints), gate, resolutions, clock)
            .execute({ constraintId: 'RC-11', as: 'tradeoff', reason: 'ledger lives in the issue tracker for v1' });
        const after = gate.runGate(run, 'requirements');
        assert.equal(after.verdict, 'GatePassed');
        assert.equal(reports.written[1]?.results[0]?.verdict, 'TradeOffApplied', 'resolve validates without writing a report');
    });

    // ENG-FR-13-UNIT-TST-04
    it('ENG-FR-13-UNIT-TST-04: a Blocking GateFailed cannot be traded off, and a proven failure cannot be resolved as passed', () => {
        const constraints = [C('RC-07', 'Blocking', ['attestation'])];
        const registry = new EvaluatorRegistry([new ScriptedEvaluator('RC-07', 'attestation', { verdict: 'GateFailed', detail: 'narration.md missing' })]);
        const resolve = new ResolveConstraint(store, git, model, new InMemoryCatalogue(constraints), runner(constraints, registry), resolutions, clock);
        assert.throws(() => resolve.execute({ constraintId: 'RC-07', as: 'tradeoff', reason: 'later' }), refusedWith('tradeoff-on-blocking'));
        assert.throws(() => resolve.execute({ constraintId: 'RC-07', as: 'passed', reason: 'it is fine' }), refusedWith('resolve-proven-failure'));

        resolutions.record('feature--news-feed', 'requirements-compliance', { constraintId: 'RC-07', as: 'tradeoff', reason: 'written by hand', at: clock.now() });
        assert.equal(runner(constraints, registry).runGate(run, 'requirements').verdict, 'GateFailed', 'a hand-written trade-off on Blocking is ignored');
    });

    // ENG-FR-13-UNIT-TST-05
    it('ENG-FR-13-UNIT-TST-05: a resolution needs a reason, an open item to resolve and a known constraint', () => {
        const constraints = [C('RC-05', 'Blocking', ['judgment']), C('RC-01', 'Blocking', ['mechanical'])];
        const registry = new EvaluatorRegistry([new ScriptedEvaluator('RC-01', 'mechanical', { verdict: 'GatePassed', detail: 'ok' })]);
        const resolve = new ResolveConstraint(store, git, model, new InMemoryCatalogue(constraints), runner(constraints, registry), resolutions, clock);
        assert.throws(() => resolve.execute({ constraintId: 'RC-05', as: 'passed', reason: '  ' }), refusedWith('resolve-needs-reason'));
        assert.throws(() => resolve.execute({ constraintId: 'RC-01', as: 'passed', reason: 'x' }), refusedWith('resolve-nothing-open'));
        assert.throws(() => resolve.execute({ constraintId: 'XX-99', as: 'passed', reason: 'x' }), refusedWith('unknown-constraint'));
    });

    // ENG-FR-12 — scope of the documentation pass and of Final check (Milestone 4 · Milestone 6)
    it('ENG-FR-12: the documentation pass skips full-run-only constraints unless full; Final re-runs every gate of the ladder', () => {
        const constraints: Array<Constraint> = [
            { ...C('RC-01', 'Blocking', ['mechanical']) },
            { ...C('SD-01', 'Blocking', ['mechanical']), milestone: 2, gate: 'SystemDesign' },
            { ...C('TS-01', 'Blocking', ['mechanical']), milestone: 5, gate: 'Testing' },
            { ...C('DM-01', 'Blocking', ['mechanical']), milestone: 4, gate: 'DocumentationMaintenance' },
            { ...C('DM-06', 'Blocking', ['mechanical'], 'As-built reconciliation before production-ready (full run only)'), milestone: 4, gate: 'DocumentationMaintenance' },
        ];
        const gate = runner(constraints);
        gate.runDocumentationPass(run, 'requirements', false);
        assert.deepEqual(reports.written[0]?.results.map((result) => [result.id, result.verdict]), [['DM-01', 'NeedsConsideration'], ['DM-06', 'n/a']]);
        gate.runDocumentationPass(run, 'testing', true);
        assert.equal(reports.written[1]?.results[1]?.verdict, 'NeedsConsideration');

        const analysis = { ...run, ladder: ['requirements', 'design', 'final'] as const };
        gate.runGate(analysis as never, 'final');
        assert.equal(reports.written[2]?.gate, 'PipelineRules');
        assert.deepEqual(reports.written[2]?.results.map((result) => result.id), ['RC-01', 'SD-01', 'DM-01', 'DM-06'], 'Testing is not on this ladder');
    });

    // ENG-FR-13-UNIT-TST-06
    it('ENG-FR-13-UNIT-TST-06: rules disabled in the profile report n/a (disabled); a disabled milestone\'s gate passes as all n/a', () => {
        const constraints: Array<Constraint> = [
            { ...C('RC-01', 'Blocking', ['mechanical']), rules: ['REQ-093', 'ARC-130'] },
            { ...C('RC-02', 'Blocking', ['mechanical']), rules: ['ARC-130'] },
            { ...C('DM-01', 'Blocking', ['mechanical']), milestone: 4, gate: 'DocumentationMaintenance', rules: ['DOC-001'] },
        ];
        profile = { ...DEFAULT_PROFILE, overrides: [{ rule: 'ARC-130', override: 'off', reason: 'single-tenant' }], milestones: DEFAULT_PROFILE.milestones.map((row) => row.milestone === 4 ? { ...row, active: false, reason: 'deferred' } : row) };
        const gate = runner(constraints);
        gate.runGate(run, 'requirements');
        assert.deepEqual(reports.written[0]?.results.map((result) => [result.id, result.verdict, result.detail]), [
            ['RC-01', 'NeedsConsideration', 'mechanical validator not built (G6)'],
            ['RC-02', 'n/a', 'disabled in pipeline.profile'],
        ]);
        const docs = gate.runDocumentationPass(run, 'requirements', false);
        assert.equal(docs.verdict, 'GatePassed');
        assert.deepEqual(reports.written[1]?.results.map((result) => [result.id, result.verdict]), [['DM-01', 'n/a']]);
    });

    // ENG-FR-13-UNIT-TST-07
    it('ENG-FR-13-UNIT-TST-07: a gate that finds no constraints for an active milestone fails — it never passes empty', () => {
        const outcome = runner([]).runGate(run, 'requirements');
        assert.equal(outcome.verdict, 'GateFailed');
        assert.match(outcome.summary, /no constraints/);
        assert.equal(runner([]).runRunStart(run).verdict, 'GateFailed');
    });

    // ENG-FR-14-UNIT-TST-01
    it('ENG-FR-14-UNIT-TST-01: the report follows the ENFORCEMENT-LAYERS.md §5 layout', () => {
        const registry = new EvaluatorRegistry([
            new ScriptedEvaluator('RC-01', 'mechanical', { verdict: 'GatePassed', detail: '' }),
            new ScriptedEvaluator('RC-07', 'attestation', { verdict: 'GateFailed', detail: 'narration.md missing' }),
        ]);
        new JudgeConstraint(store, git, model, new InMemoryCatalogue([C('RC-05', 'Blocking', ['judgment'])]), judgments, clock)
            .execute({ constraintId: 'RC-05', concern: 'NEWS-FR-04: "fast" has no threshold' });
        runner([
            C('RC-01', 'Blocking', ['mechanical'], 'one source of truth'),
            C('RC-05', 'Blocking', ['judgment'], 'acceptance is testable'),
            C('RC-07', 'Blocking', ['attestation'], 'scenarios narrated unaided'),
        ], registry).runGate(run, 'requirements');
        const text = new ReportPrinter().format(reports.written[0] as never);
        assert.equal(text, [
            'ValidationRun::RequirementsCompliance   branch=feature/news-feed   stage=Requirements',
            ' RC-01  one source of truth                       mechanical   L2      GatePassed',
            ' RC-05  acceptance is testable                    judgment     L2      NeedsConsideration  NEWS-FR-04: "fast" has no threshold',
            ' RC-07  scenarios narrated unaided                attestation  L2      GateFailed          narration.md missing',
            'VERDICT: GateFailed (1 Blocking) · 1 NeedsConsideration open  →  stage stays at Requirements',
        ].join('\n'));
    });
});
