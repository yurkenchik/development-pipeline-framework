import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckEvaluator } from '../../src/application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';
import { RequirementsEvaluators } from '../../src/infrastructure/evaluators/RequirementsEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { hostRepo } from '../support/hostRepo.ts';
import { REQUIREMENTS_PATH, commit, requirementsDoc, requirementsWithRounds, writeDoc } from '../support/requirementsDoc.ts';

const evaluators = new RequirementsEvaluators().all();

function check(host: string, id: string, kind: CheckKind): KindResult {
    const evaluator: CheckEvaluator | undefined = evaluators.find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined, `${id} ${kind} is built`);
    const context: EvaluationContext = { hostRoot: host, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs', full: false, profile: DEFAULT_PROFILE };
    return evaluator.evaluate(context);
}

function edit(host: string, from: string, to: string): void {
    const content = readFileSync(join(host, REQUIREMENTS_PATH), 'utf8');
    assert.ok(content.includes(from), from);
    writeDoc(host, content.replace(from, to));
}

describe('VAL-FR-01 — the requirement catalogue’s shape (RC-01, RC-03, RC-04, RC-11, RC-16)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        requirementsWithRounds(host);
    });

    // VAL-FR-01-UNIT-TST-06 (through every check)
    it('VAL-FR-01-UNIT-TST-06: no doc on the branch, or a doc out of template shape, fails every requirements check', () => {
        const empty = hostRepo('feature/other');
        assert.match(check(empty, 'RC-04', 'mechanical').detail, /no REQUIREMENTS\.md under docs\/ changed on this branch/);
        edit(host, '## 3. Decisions', '## Decisions');
        const result = check(host, 'RC-04', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /not in template shape: docs\/news-feed\/REQUIREMENTS\.md: section "## 3\." missing/);
    });

    // VAL-FR-01-UNIT-TST-01
    it('VAL-FR-01-UNIT-TST-01: RC-01 — one doc per feature code, every ID defined once across the repo', () => {
        assert.equal(check(host, 'RC-01', 'mechanical').verdict, 'GatePassed');
        writeDoc(host, requirementsDoc('NEWS'), 'docs/news-archive/REQUIREMENTS.md');
        const twice = check(host, 'RC-01', 'mechanical');
        assert.equal(twice.verdict, 'GateFailed');
        assert.match(twice.detail, /feature code NEWS is declared in 2 docs/);
        assert.match(twice.detail, /NEWS-BR-01 is defined 2 times/);
    });

    // VAL-FR-01-UNIT-TST-02
    it('VAL-FR-01-UNIT-TST-02: RC-03 — a BR sits in §1 and an FR in §2, nowhere else', () => {
        assert.equal(check(host, 'RC-03', 'mechanical').verdict, 'GatePassed');
        edit(host, '### NEWS-FR-01: The feed', '### NEWS-BR-02: The feed');
        const result = check(host, 'RC-03', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /REQUIREMENTS\.md:26 NEWS-BR-02 is a business requirement in §2/);
    });

    // VAL-FR-01-UNIT-TST-03
    it('VAL-FR-01-UNIT-TST-03: RC-04 — Acceptance and Tests present and filled on every requirement', () => {
        assert.equal(check(host, 'RC-04', 'mechanical').verdict, 'GatePassed');
        edit(host, "- **Acceptance:** a draft article never appears in any reader's feed.", '- **Acceptance:** {{observable condition}}');
        edit(host, '- **Tests:** `NEWS-FR-01-UNIT-TST-01`, `NEWS-FR-01-INT-TST-01`\n', '');
        const result = check(host, 'RC-04', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /:16 NEWS-BR-01: Acceptance is empty/);
        assert.match(result.detail, /:26 NEWS-FR-01: Tests is missing/);
    });

    // VAL-FR-01-UNIT-TST-04
    it('VAL-FR-01-UNIT-TST-04: RC-11 — owner, value, ledger State, Linked to and derived test IDs (invariants stay judgment)', () => {
        assert.equal(check(host, 'RC-11', 'mechanical').verdict, 'GatePassed');
        edit(host, '`NEWS-FR-01-INT-TST-01`', '`NEWS-INT-TST-01`');
        edit(host, '- **Author / owner:** Ana (editor-in-chief)', '- **Author / owner:** {{name}}');
        edit(host, 'A reader trusts the feed because drafts never leak into it.\n', '');
        edit(host, '| `NEWS-FR-01` | ✅ | ✅ | — | Ready |', '| `NEWS-FR-01` | ✅ | ✅ | — | |');
        const detail = check(host, 'RC-11', 'mechanical').detail;
        assert.match(detail, /owner is not named/);
        assert.match(detail, /NEWS-BR-01: no value statement/);
        assert.match(detail, /NEWS-FR-01: test ID NEWS-INT-TST-01 does not derive from NEWS-FR-01/);
        assert.match(detail, /NEWS-FR-01: no State in the re-validation ledger/);
    });

    // VAL-FR-01-UNIT-TST-05
    it('VAL-FR-01-UNIT-TST-05: RC-16 — decisions have their own IDs, links point at real decisions, a superseded requirement names its successor', () => {
        assert.equal(check(host, 'RC-16', 'mechanical').verdict, 'GatePassed');
        edit(host, '- **Linked to:** `NEWS-DEC-01`\n', '- **Linked to:** `NEWS-DEC-07`\n');
        edit(host, '### NEWS-FR-01: The feed filters by status', '### NEWS-FR-01: The feed filters by status (superseded)');
        edit(host, '| `NEWS-DEC-01` | 2026-12-08', '| Filtering | 2026-12-08');
        const detail = check(host, 'RC-16', 'mechanical').detail;
        assert.match(detail, /decision row 1 has no NEWS-DEC-NN ID/);
        assert.match(detail, /NEWS-BR-01 links NEWS-DEC-07, which is not in §3/);
        assert.match(detail, /NEWS-FR-01 is superseded but names no successor/);
    });
});

describe('VAL-FR-02 — requirement history (RC-02, RC-09, RC-10, RC-16)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        requirementsWithRounds(host);
    });

    // VAL-FR-02-UNIT-TST-01
    it('VAL-FR-02-UNIT-TST-01: RC-02 — every heading carries an ID, and a retired ID never returns with another requirement', () => {
        assert.equal(check(host, 'RC-02', 'mechanical').verdict, 'GatePassed');
        edit(host, '## 2. Technical / Functional Requirements (`NEWS-FR-NN`)\n', '## 2. Technical / Functional Requirements (`NEWS-FR-NN`)\n\n### Caching\n');
        assert.match(check(host, 'RC-02', 'mechanical').detail, /:26 heading "Caching" carries no NEWS-BR-NN \/ NEWS-FR-NN ID/);

        const reused = hostRepo('feature/news-feed');
        requirementsWithRounds(reused);
        const content = readFileSync(join(reused, REQUIREMENTS_PATH), 'utf8');
        writeDoc(reused, content.replace(/### NEWS-FR-01[\s\S]*?- \*\*Re-validation:\*\* R1 ✅ · R2 ✅\n/, ''));
        commit(reused, 'Removed FR-01');
        writeDoc(reused, content.replace('The feed filters by status', 'Feed is cached for a minute'));
        const result = check(reused, 'RC-02', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /NEWS-FR-01 was retired \("The feed filters by status"\) and is back as "Feed is cached for a minute"/);
    });

    // VAL-FR-02-UNIT-TST-02
    it('VAL-FR-02-UNIT-TST-02: RC-10 — an Acceptance changed after Round 1 is flagged for judgment, not failed', () => {
        assert.equal(check(host, 'RC-10', 'mechanical').verdict, 'GatePassed');
        edit(host, "never appears in any reader's feed.", "never appears in any reader's feed or e-mail digest.");
        const result = check(host, 'RC-10', 'mechanical');
        assert.equal(result.verdict, 'NeedsConsideration');
        assert.match(result.detail, /NEWS-BR-01: Acceptance changed after Round 1 — a clarification, or new scope that needs a new requirement\?/);
    });

    // VAL-FR-02-UNIT-TST-03
    it('VAL-FR-02-UNIT-TST-03: RC-09 — a requirement edited after its last round has 0 rounds, until a later change records them again', () => {
        assert.equal(check(host, 'RC-09', 'mechanical').verdict, 'GatePassed');
        edit(host, 'The feed query returns only articles', 'The feed query returns only the articles');
        const reset = check(host, 'RC-09', 'mechanical');
        assert.equal(reset.verdict, 'GateFailed');
        assert.match(reset.detail, /:26 NEWS-FR-01 changed after its last re-validation round — 0 rounds until re-validated/);
        commit(host, 'Reworded FR-01');
        edit(host, '- **Re-validation:** R1 ✅ · R2 ✅\n\n## 3.', '- **Re-validation:** R1 ✅ · R2 ✅ · R3 ✅\n\n## 3.');
        assert.equal(check(host, 'RC-09', 'mechanical').verdict, 'GatePassed', 'rounds recorded again after the edit');

        const together = hostRepo('feature/news-feed');
        writeDoc(together, requirementsDoc());
        commit(together, 'Requirements and their rounds in one change');
        assert.equal(check(together, 'RC-09', 'mechanical').verdict, 'GateFailed', 'rounds written with the text are not rounds');
    });

    // VAL-FR-02-UNIT-TST-04
    it('VAL-FR-02-UNIT-TST-04: RC-16 — requirements and decisions are append-only: removing one fails', () => {
        edit(host, '| `NEWS-DEC-01` | 2026-12-08 | Where drafts are filtered | in the query | in the view | two-way |\n', '');
        edit(host, '`NEWS-DEC-01`', '`NEWS-BR-01`');
        edit(host, '`NEWS-DEC-01`, ', '');
        const result = check(host, 'RC-16', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /NEWS-DEC-01 was removed — decisions and requirements are append-only; supersede instead/);
    });
});

describe('VAL-FR-03 — requirements evidence (RC-09, RC-14, RC-15) and profile hygiene (RS-04)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        requirementsWithRounds(host);
    });

    // VAL-FR-03-UNIT-TST-01
    it('VAL-FR-03-UNIT-TST-01: RC-09 — every requirement shows at least two passed rounds', () => {
        assert.equal(check(host, 'RC-09', 'evidence').verdict, 'GatePassed');
        edit(host, '- **Re-validation:** R1 ✅ · R2 ✅\n\n## 3.', '- **Re-validation:** R1 ✅ · R2 ⏳\n\n## 3.');
        const result = check(host, 'RC-09', 'evidence');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /:26 NEWS-FR-01 has 1 passed round, needs 2/);
    });

    // VAL-FR-03-UNIT-TST-02
    it('VAL-FR-03-UNIT-TST-02: RC-14 — the ledger has distinct lens columns and one row per requirement that agrees with it', () => {
        assert.equal(check(host, 'RC-14', 'evidence').verdict, 'GatePassed');
        edit(host, '| `NEWS-FR-01` | ✅ | ✅ | — | Ready |\n', '| `NEWS-FR-09` | ✅ | ✅ | — | Ready |\n');
        edit(host, '| R2 Feasibility |', '| R2 Value |');
        const detail = check(host, 'RC-14', 'evidence').detail;
        assert.match(detail, /lens "Value" is used by 2 rounds/);
        assert.match(detail, /NEWS-FR-01 has no ledger row/);
        assert.match(detail, /ledger row NEWS-FR-09 names no requirement/);

        const disagree = hostRepo('feature/news-feed');
        requirementsWithRounds(disagree);
        const content = readFileSync(join(disagree, REQUIREMENTS_PATH), 'utf8');
        writeDoc(disagree, content.replace('| `NEWS-BR-01` | ✅ | ✅ |', '| `NEWS-BR-01` | ✅ | ⏳ |'));
        assert.match(check(disagree, 'RC-14', 'evidence').detail, /NEWS-BR-01: ledger shows 1 passed round, the requirement shows 2/);
    });

    // VAL-FR-03-UNIT-TST-03
    it('VAL-FR-03-UNIT-TST-03: RC-15 — every business requirement predicts metric · baseline · target · window · falsifier', () => {
        assert.equal(check(host, 'RC-15', 'evidence').verdict, 'GatePassed');
        edit(host, 'draft leaks reported · 3 per month · 0 · 90 days · any leak report', 'fewer leaks');
        const result = check(host, 'RC-15', 'evidence');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /:16 NEWS-BR-01: Predicted outcome needs metric · baseline · target · window · falsifier \(has 1 of 5\)/);
    });
});
