import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ConstraintsMarkdownParser } from '../../src/infrastructure/ConstraintsMarkdownParser.ts';
import { ConstraintsManifestBuilder } from '../../src/infrastructure/ConstraintsManifestBuilder.ts';

const FRAMEWORK_ROOT = new URL('../../../', import.meta.url).pathname;
const MANIFEST = new URL('../../data/constraints.json', import.meta.url).pathname;

describe('ENG-FR-11 — constraints become a machine-readable manifest', () => {
    const builder = new ConstraintsManifestBuilder(FRAMEWORK_ROOT);

    // ENG-FR-11-UNIT-TST-01
    it('ENG-FR-11-UNIT-TST-01: every CONSTRAINTS.md parses into id, milestone, gate, severity, title, rules, kinds, layer', () => {
        const manifest = builder.build();
        const ids = manifest.constraints.map((constraint) => constraint.id);
        assert.ok(ids.includes('RS-01') && ids.includes('RC-10') && ids.includes('SD-04') && ids.includes('AR-21') && ids.includes('DM-06') && ids.includes('TS-32'));
        assert.equal(new Set(ids).size, ids.length, 'constraint IDs are unique');

        assert.equal(ids.includes('RC-08'), false, 'RC-08 is retired (FW-DEC-45)');
        assert.deepEqual(manifest.constraints.filter((constraint) => constraint.rules.includes('REQ-040')).map((constraint) => constraint.id), ['RC-09']);
        assert.equal(ids.includes('RC-07'), false, 'RC-07 is retired (FW-DEC-46)');
        assert.deepEqual(manifest.constraints.filter((constraint) => constraint.rules.includes('REQ-041')).map((constraint) => constraint.id), ['RC-09']);
        const rc06 = manifest.constraints.find((constraint) => constraint.id === 'RC-06');
        assert.deepEqual(rc06, {
            id: 'RC-06',
            milestone: 1,
            gate: 'RequirementsCompliance',
            severity: 'Blocking',
            title: 'No contradiction or open question left unresolved',
            rules: ['REQ-047'],
            kinds: ['evidence'],
            layer: '2',
        });
        assert.deepEqual(manifest.constraints.find((constraint) => constraint.id === 'SD-02')?.kinds, ['attestation']);
        const rc03 = manifest.constraints.find((constraint) => constraint.id === 'RC-03');
        assert.deepEqual(rc03?.kinds, ['mechanical', 'judgment']);
        const ts32 = manifest.constraints.find((constraint) => constraint.id === 'TS-32');
        assert.equal(ts32?.severity, 'Hardening');
        assert.deepEqual(ts32?.kinds, ['mechanical', 'judgment'], '"mixed" means mechanical + judgment');
        assert.equal(manifest.constraints.find((constraint) => constraint.id === 'RS-01')?.gate, 'RunStart');
        assert.equal(manifest.constraints.find((constraint) => constraint.id === 'DM-01')?.gate, 'DocumentationMaintenance');
    });

    // ENG-FR-11-UNIT-TST-02
    it('ENG-FR-11-UNIT-TST-02: every rule of a milestone is cited exactly once by that milestone’s constraints — and a gap is caught', () => {
        assert.deepEqual(builder.coverageProblems(builder.build()), []);
        const parser = new ConstraintsMarkdownParser();
        const broken = parser.parse([
            '## 2. Blocking constraints',
            '### RC-01 — Twice',
            '- **Rules:** REQ-001, REQ-001',
            '- **Check:** mechanical — x',
            '- **Layer:** 2',
        ].join('\n'), 1, 'RequirementsCompliance');
        const problems = builder.coverageProblems({ constraints: broken, generatedFrom: [] });
        assert.ok(problems.some((problem) => problem.includes('REQ-001') && problem.includes('2 times')));
        assert.ok(problems.some((problem) => problem.includes('REQ-002') && problem.includes('not cited')));
    });

    // ENG-FR-11-UNIT-TST-03
    it('ENG-FR-11-UNIT-TST-03: the committed constraints.json is current (the --check mode)', () => {
        const committed = readFileSync(MANIFEST, 'utf8');
        assert.equal(committed, builder.render(builder.build()), 'run: node engine/tools/build-constraints.ts');
    });
});
