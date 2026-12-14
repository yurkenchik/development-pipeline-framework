import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HookSettings } from '../../src/domain/HookSettings.ts';
import { RunStartEvaluators } from '../../src/infrastructure/evaluators/RunStartEvaluators.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const REGISTRY = new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url).pathname;

function contextWith(profile: PipelineProfile, root = mkdtempSync(join(tmpdir(), 'pipeline-runstart-'))): EvaluationContext {
    return { hostRoot: root, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs', full: false, profile };
}

describe('ENG-FR-15 — the RunStart checks that exist', () => {
    const [rs01, rs02, rs03] = new RunStartEvaluators(REGISTRY, new HookSettings((event) => `pipeline hook ${event}`), loadRoomModel()).all();

    // ENG-FR-15-UNIT-TST-01
    it('ENG-FR-15-UNIT-TST-01: RS-01 — unknown rule IDs, non-isolatable overrides and Milestone 6 off fail the profile', () => {
        assert.equal(rs01?.evaluate(contextWith(DEFAULT_PROFILE)).verdict, 'GatePassed');
        const unknown = rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, overrides: [{ rule: 'ARC-999', override: 'off', reason: 'x' }] }));
        assert.equal(unknown?.verdict, 'GateFailed');
        assert.match(unknown?.detail ?? '', /ARC-999 is not in the registry/);
        const locked = rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, overrides: [{ rule: 'REQ-001', override: 'off', reason: 'x' }] }));
        assert.match(locked?.detail ?? '', /REQ-001 is not isolatable/);
        const gateOff = rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, milestones: [{ milestone: 6, active: false, reason: 'x' }] }));
        assert.match(gateOff?.detail ?? '', /Milestone 6/);
    });

    // ENG-FR-15-UNIT-TST-02 (RS-02)
    it('ENG-FR-15-UNIT-TST-02: RS-02 — a disabled Blocking rule needs the owner’s sign-off', () => {
        const profile = { ...DEFAULT_PROFILE, overrides: [{ rule: 'ARC-112', override: 'off', reason: 'no async in this service' }] };
        const root = mkdtempSync(join(tmpdir(), 'pipeline-runstart-'));
        const missing = rs02?.evaluate(contextWith(profile, root));
        assert.equal(missing?.verdict, 'GateFailed');
        assert.match(missing?.detail ?? '', /sign-off-ARC-112\.md/);
        mkdirSync(join(root, '.pipeline', 'attestations', 'feature--news-feed', 'run-start'), { recursive: true });
        writeFileSync(join(root, '.pipeline', 'attestations', 'feature--news-feed', 'run-start', 'sign-off-ARC-112.md'), 'ARC-112 · no async · 2026-12-07');
        assert.equal(rs02?.evaluate(contextWith(profile, root)).verdict, 'GatePassed');
        const ruleSetOff = rs02?.evaluate(contextWith({ ...DEFAULT_PROFILE, ruleSets: DEFAULT_PROFILE.ruleSets.map((set) => set.prefix === 'DOC' ? { ...set, active: false, reason: 'x' } : set) }));
        assert.match(ruleSetOff?.detail ?? '', /sign-off-DOC\.md/);
    });

    // ENG-FR-15-UNIT-TST-04 (RS-03)
    it('ENG-FR-15-UNIT-TST-04: RS-03 — every milestone and every rule area has a toggle, and every off has a reason', () => {
        assert.equal(rs03?.evaluate(contextWith(DEFAULT_PROFILE)).verdict, 'GatePassed');
        const missingArea = rs03?.evaluate(contextWith({ ...DEFAULT_PROFILE, ruleSets: DEFAULT_PROFILE.ruleSets.filter((set) => set.prefix !== 'DSN') }));
        assert.match(missingArea?.detail ?? '', /DSN/);
        const noReason = rs03?.evaluate(contextWith({ ...DEFAULT_PROFILE, milestones: DEFAULT_PROFILE.milestones.map((row) => row.milestone === 2 ? { ...row, active: false } : row) }));
        assert.match(noReason?.detail ?? '', /Milestone 2 is off without a reason/);
    });

    // VAL-FR-07-UNIT-TST-03 (RS-01 — OP-V1: a host-tool constraint without a command never runs silently)
    it('VAL-FR-07-UNIT-TST-03: RS-01 — every active host-tool constraint has a check command in §7', () => {
        assert.equal(rs01?.evaluate(contextWith(DEFAULT_PROFILE)).verdict, 'GatePassed');
        const none = rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, checkCommands: [] }));
        assert.equal(none?.verdict, 'GateFailed');
        assert.match(none?.detail ?? '', /no check command in pipeline\.profile §7 for AR-01, AR-03, AR-05/);
        const architectureOff = DEFAULT_PROFILE.milestones.map((row) => (row.milestone === 3 ? { ...row, active: false, reason: 'no new contexts' } : row));
        const testingOnly = DEFAULT_PROFILE.checkCommands.filter((row) => !row.constraints.includes('AR-01'));
        assert.equal(rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, checkCommands: testingOnly, milestones: architectureOff })).verdict, 'GatePassed', 'Milestone 3 off → not needed');
        assert.match(rs01?.evaluate(contextWith({ ...DEFAULT_PROFILE, checkCommands: [] })).detail ?? '', /TS-06, TS-12, TS-13, TS-14, TS-15, TS-18, TS-26, TS-27, TS-29, TS-31/);
    });
});
