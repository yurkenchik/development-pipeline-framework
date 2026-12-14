import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { AttestationFileEvaluator } from '../../src/infrastructure/evaluators/AttestationFileEvaluator.ts';
import { OpenQuestionsEvaluator } from '../../src/infrastructure/evaluators/OpenQuestionsEvaluator.ts';
import { ArchitectureShapeEvaluator } from '../../src/infrastructure/evaluators/ArchitectureShapeEvaluator.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';

let root: string;
let context: EvaluationContext;

function write(relative: string, content: string, secondsAgo = 0): void {
    const path = join(root, relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    const at = new Date(Date.now() - secondsAgo * 1000);
    utimesSync(path, at, at);
}

describe('ENG-FR-12 — the validators that exist today', () => {
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'pipeline-evaluators-'));
        context = { hostRoot: root, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs', full: false, profile: null };
    });

    // ENG-FR-12-UNIT-TST-02 (attestation)
    it('ENG-FR-12-UNIT-TST-02: an attestation must exist, and be newer than the fragment it attests', () => {
        const rc08 = new AttestationFileEvaluator('RC-08', 'requirements-compliance', 'shared-understanding.md', 'REQUIREMENTS.md');
        write('docs/news-feed/REQUIREMENTS.md', '# R', 60);
        assert.match(rc08.evaluate(context).detail, /missing/);

        write('.pipeline/attestations/feature--news-feed/requirements-compliance/shared-understanding.md', 'confirmed', 30);
        assert.equal(rc08.evaluate(context).verdict, 'GatePassed');

        write('docs/news-feed/REQUIREMENTS.md', '# R edited', 0);
        const stale = rc08.evaluate(context);
        assert.equal(stale.verdict, 'GateFailed');
        assert.match(stale.detail, /stale/);
    });

    // ENG-FR-12-UNIT-TST-02 (evidence · RC-06)
    it('ENG-FR-12-UNIT-TST-02: every open question needs a disposition', () => {
        const rc06 = new OpenQuestionsEvaluator();
        assert.equal(rc06.evaluate(context).verdict, 'GateFailed');
        write('.pipeline/evidence/feature--news-feed/requirements-compliance/open-questions.md', [
            '| ID | Question | Disposition |',
            '|----|----------|-------------|',
            '| Q1 | Who may unpublish? | resolved — NEWS-FR-09 |',
            '| Q2 | Paywall in v1? | deferred (owner, 2027-01-10) |',
            '- Q3 Offline reading?',
        ].join('\n'));
        const result = rc06.evaluate(context);
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /1 question/);
        write('.pipeline/evidence/feature--news-feed/requirements-compliance/open-questions.md', '- Q3 Offline reading? resolved: out of scope');
        assert.equal(rc06.evaluate(context).verdict, 'GatePassed');
    });

    // ENG-FR-12-UNIT-TST-02 (evidence · AR-20)
    it('ENG-FR-12-UNIT-TST-02: the architecture doc has every required section, filled', () => {
        const ar20 = new ArchitectureShapeEvaluator();
        assert.match(ar20.evaluate(context).detail, /no ARCHITECTURE\.md/);
        const filled = (decisions: string): string => [
            '# News feed — Architecture',
            '## 1. Context map — AR-01, AR-02, AR-12', 'feed, profile, subscriptions',
            '## 2. Design inventory — one block per context', 'ports and adapters',
            '## 3. Composition root — AR-08', 'one per deployable',
            '## 4. Cross-cutting placement — AR-09, AR-17', 'auth at the edge',
            '## 5. Architecture decisions', decisions,
        ].join('\n');
        write('docs/news-feed/ARCHITECTURE.md', filled('{{decision}}'));
        const placeholder = ar20.evaluate(context);
        assert.equal(placeholder.verdict, 'GateFailed');
        assert.match(placeholder.detail, /Architecture decisions/);
        write('docs/news-feed/ARCHITECTURE.md', filled('ADR-0001 feed store'));
        assert.equal(ar20.evaluate(context).verdict, 'GatePassed');
    });
});
