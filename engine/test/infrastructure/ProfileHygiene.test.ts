import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { ProfileHygieneEvaluator } from '../../src/infrastructure/evaluators/ProfileHygieneEvaluator.ts';
import { RequirementsEvaluators } from '../../src/infrastructure/evaluators/RequirementsEvaluators.ts';
import { RuleRegistry } from '../../src/infrastructure/evaluators/RuleRegistry.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const REGISTRY = new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url).pathname;

function contextWith(profile: PipelineProfile): EvaluationContext {
    const run = { ladder: ['requirements', 'design', 'architecture', 'testing', 'final'] } as unknown as RunSnapshot;
    return { hostRoot: '/host', branchSlug: 'feature--news-feed', run, docsHome: 'docs', full: false, profile };
}

describe('VAL-FR-03 — RS-04, the mechanical half of profile hygiene', () => {
    const rs04 = new ProfileHygieneEvaluator(new RuleRegistry(REGISTRY), loadRoomModel());

    // VAL-FR-03-UNIT-TST-04
    it('VAL-FR-03-UNIT-TST-04: unknown or repeated toggle rows, and disabling every room of the ladder, fail', () => {
        assert.equal(rs04.constraintId, 'RS-04');
        assert.equal(rs04.kind, 'mechanical');
        assert.deepEqual(rs04.evaluate(contextWith(DEFAULT_PROFILE)), { verdict: 'GatePassed', detail: '' });
        const unknown = rs04.evaluate(contextWith({
            ...DEFAULT_PROFILE,
            milestones: [...DEFAULT_PROFILE.milestones, { milestone: 9, active: true, reason: '' }, { milestone: 2, active: false, reason: 'x' }],
            ruleSets: [...DEFAULT_PROFILE.ruleSets, { prefix: 'XYZ', active: true, reason: '' }],
        }));
        assert.equal(unknown.verdict, 'GateFailed');
        assert.match(unknown.detail, /milestone row 9 is not a milestone/);
        assert.match(unknown.detail, /Milestone 2 has 2 rows/);
        assert.match(unknown.detail, /rule-set XYZ- is not in the registry/);

        const allOff = DEFAULT_PROFILE.milestones.map((row) => (row.milestone === 6 ? row : { ...row, active: false, reason: 'not needed' }));
        const broken = rs04.evaluate(contextWith({ ...DEFAULT_PROFILE, milestones: allOff }));
        assert.match(broken.detail, /disabling Milestones 1, 2, 3, 5 leaves this ladder with no room to work in/);
    });
});

describe('VAL-BR-02 — a check never claims more than it proves', () => {
    // VAL-BR-02-UNIT-TST-01
    it('VAL-BR-02-UNIT-TST-01: every partial V1 check leaves a judgment part, and its constraint text says what that part covers', () => {
        const manifest = JSON.parse(readFileSync(new URL('../../data/constraints.json', import.meta.url), 'utf8')) as { constraints: Array<{ id: string; kinds: Array<string> }> };
        const constraints = readFileSync(new URL('../../../milestones/01-requirements-compliance/CONSTRAINTS.md', import.meta.url), 'utf8');
        for (const id of ['RC-03', 'RC-10', 'RC-11', 'RC-14', 'RC-15', 'RC-16']) {
            assert.ok(manifest.constraints.find((constraint) => constraint.id === id)?.kinds.includes('judgment'), `${id} keeps a judgment part`);
        }
        assert.match(constraints, /\| RC-11 \|.*judgment \(invariants/);
        assert.match(constraints, /\| RC-16 \|.*judgment \(out-of-scope, minimum slice, dependencies/);
        const built = new RequirementsEvaluators().all().map((evaluator) => `${evaluator.constraintId}:${evaluator.kind}`);
        assert.deepEqual(built, [
            'RC-01:mechanical', 'RC-02:mechanical', 'RC-03:mechanical', 'RC-04:mechanical', 'RC-09:evidence', 'RC-09:mechanical',
            'RC-10:mechanical', 'RC-11:mechanical', 'RC-14:evidence', 'RC-15:evidence', 'RC-16:mechanical',
        ]);
    });
});
