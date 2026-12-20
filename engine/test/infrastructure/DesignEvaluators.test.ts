import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';
import { DesignEvaluators } from '../../src/infrastructure/evaluators/DesignEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { DESIGN_PATH, designDoc, passRecord, writePasses } from '../support/designDoc.ts';
import { hostRepo } from '../support/hostRepo.ts';
import { commit } from '../support/requirementsDoc.ts';

const PASS_FOLDER = '.pipeline/evidence/feature--news-feed/system-design';

function check(host: string, id: string, kind: 'evidence' | 'mechanical' = 'evidence'): KindResult {
    const evaluator = new DesignEvaluators().all().find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined, `${id} ${kind} is built`);
    const context: EvaluationContext = { hostRoot: host, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs', full: false, profile: DEFAULT_PROFILE };
    return evaluator.evaluate(context);
}

function edit(host: string, from: string, to: string): void {
    const content = readFileSync(join(host, DESIGN_PATH), 'utf8');
    assert.ok(content.includes(from), from);
    writeFileSync(join(host, DESIGN_PATH), content.replace(from, to));
}

describe('VAL-FR-06 — the system design carries every entry the Design gate reads (SD-01, SD-05, SD-06, SD-08, SD-09)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        mkdirSync(dirname(join(host, DESIGN_PATH)), { recursive: true });
        writeFileSync(join(host, DESIGN_PATH), designDoc());
        commit(host, 'Created the system design');
    });

    // VAL-FR-06-UNIT-TST-02
    it('VAL-FR-06-UNIT-TST-02: the template-shaped design passes; no design, or one out of shape, fails', () => {
        for (const id of ['SD-01', 'SD-05', 'SD-06', 'SD-08', 'SD-09']) {
            assert.deepEqual(check(host, id), { verdict: 'GatePassed', detail: '' }, id);
        }
        assert.deepEqual(check(host, 'SD-05', 'mechanical'), { verdict: 'GatePassed', detail: '' });
        assert.match(check(hostRepo('feature/other'), 'SD-01').detail, /no system-design\.md under docs\/ changed on this branch/);
        edit(host, '## 6. Seams under test — SD-06', '## Seams');
        assert.match(check(host, 'SD-06').detail, /not in template shape: docs\/news-feed\/system-design\.md: section "## 6\." missing/);
    });

    // VAL-FR-06-UNIT-TST-02 (SD-01)
    it('VAL-FR-06-UNIT-TST-02: SD-01 — a recognised approach per component, boundaries and flow drawn, a guardian per invariant, no assumed entry relied on', () => {
        edit(host, '| FeedBuilder | builds a reader’s feed | Layered / hexagonal (DDD) |', '| FeedBuilder | builds a reader’s feed | microservices |');
        edit(host, '| a draft never reaches a feed | FeedBuilder |', '| a draft never reaches a feed | Moderator |');
        edit(host, '| 1 | FeedBuilder | ArticleStore | published articles query | sync |\n', '');
        edit(host, '| persistence | repository port + adapter | `src/main/catalog/` | VERIFIED |', '| persistence | repository port + adapter | `src/main/catalog/` | ASSUMED ⏳ |');
        const detail = check(host, 'SD-01').detail;
        assert.match(detail, /component FeedBuilder names no recognised design approach \("microservices"\)/);
        assert.match(detail, /invariant "a draft never reaches a feed" is guarded by Moderator, which is not a component in §1/);
        assert.match(detail, /§3 draws no data & control flow/);
        assert.match(detail, /the design relies on an ASSUMED inventory entry: persistence/);
    });

    // VAL-FR-06-UNIT-TST-02 (SD-05, SD-06, SD-08, SD-09)
    it('VAL-FR-06-UNIT-TST-02: SD-05 features, flags and dependencies; SD-06 seams; SD-08 effect order and events; SD-09 inventory provenance and the carried-forward line', () => {
        edit(host, '| personal feed | src/main/feed | `NEWS_FEED` | retain — rows ignored while off |', '| personal feed | src/main/feed | `NEWS_FEED` | |\n| digest | src/main/digest | `NEWS_FEED` | ignore |');
        edit(host, '| Postgres | ArticleStore | feed shows the last cached page | VERIFIED |', '| Postgres | ArticleStore | | VERIFIED |');
        edit(host, '| ArticleStore port | FeedBuilder ↔ Postgres | faked |', '| ArticleStore port | FeedBuilder ↔ Postgres | |');
        edit(host, '| 2 | RefreshFeed | dispatch FeedRefreshed | consumers dedupe by feed version |', '| 3 | RefreshFeed | dispatch FeedRefreshed | |');
        edit(host, '| FeedRefreshed | readerId, articleIds, feed version | v1 |', '| FeedRefreshed | readerId, articleIds, feed version | |');
        edit(host, '| `src/main/catalog/ArticleStore.ts` | VERIFIED |', '| `src/main/catalog/ArticleStore.ts` | |');
        edit(host, ' (DSN-010): none', ' (DSN-010):');
        assert.match(check(host, 'SD-05', 'mechanical').detail, /flag NEWS_FEED governs 2 features \(personal feed, digest\) — one flag, one feature/);
        const features = check(host, 'SD-05').detail;
        assert.match(features, /feature personal feed documents no disabled path for its data/);
        assert.match(features, /dependency Postgres has no failure story/);
        assert.match(check(host, 'SD-06').detail, /seam ArticleStore port does not say whether it is real or faked in tests/);
        const effects = check(host, 'SD-08').detail;
        assert.match(effects, /RefreshFeed: effects are not numbered 1, 2, … in order \(1, 3\)/);
        assert.match(effects, /RefreshFeed effect 3 states no failure semantics/);
        assert.match(effects, /event FeedRefreshed has no contract version/);
        const inventory = check(host, 'SD-09').detail;
        assert.match(inventory, /inventory entry ArticleStore has no provenance mark/);
        assert.match(inventory, /§8 does not state the corrections carried forward \(each, or "none"\)/);
    });
});

describe('VAL-FR-06 — SD-03, one validation-pass record per pass', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        mkdirSync(dirname(join(host, DESIGN_PATH)), { recursive: true });
        writeFileSync(join(host, DESIGN_PATH), designDoc());
        writePasses(host);
    });

    // VAL-FR-06-UNIT-TST-03
    it('VAL-FR-06-UNIT-TST-03: all six passes recorded in shape pass; a missing pass, a broken CORRECTION or an UNSOUND verdict fails; uncited findings are dropped', () => {
        assert.deepEqual(check(host, 'SD-03'), { verdict: 'GatePassed', detail: '' });
        rmSync(join(host, PASS_FOLDER, 'pass-blast-radius.md'));
        const correction = ['### CORRECTION C-01', '- **Finding:** two components own the feed', '- **Cites:** ArticleStore', '- **Proposal:** merge them', '- **Cost:**', '- **Verdict-if-ignored:** UNSOUND'].join('\n');
        writeFileSync(join(host, PASS_FOLDER, 'pass-component-fit.md'), passRecord('component-fit', correction, 'UNSOUND'));
        const uncited = ['### CORRECTION C-02', '- **Finding:** feels slow', '- **Cites:**', '- **Proposal:** cache', '- **Cost:** none', '- **Verdict-if-ignored:** SOUND-WITH-CONDITIONS'].join('\n');
        writeFileSync(join(host, PASS_FOLDER, 'pass-pattern-fit.md'), passRecord('pattern-fit', uncited, 'SOUND-WITH-CONDITIONS'));
        const result = check(host, 'SD-03');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /pass-blast-radius\.md missing/);
        assert.match(result.detail, /pass-component-fit\.md C-01: no Cost/);
        assert.match(result.detail, /pass-component-fit\.md: verdict UNSOUND — the design fails this pass/);
        assert.doesNotMatch(result.detail, /C-02/, 'an uncited finding is dropped, never gated on');
        writeFileSync(join(host, PASS_FOLDER, 'pass-approach-conformance.md'), passRecord('approach-conformance', ''));
        assert.match(check(host, 'SD-03').detail, /pass-approach-conformance\.md: neither "No findings\." nor a CORRECTION/);
    });
});

describe('VAL-BR-02 — the V3 design checks claim only what they prove (OP-V7)', () => {
    // VAL-BR-02-UNIT-TST-01 (V3 design)
    it('VAL-BR-02-UNIT-TST-01: the built SD checks read the new Milestone 2 templates, and keep each constraint’s judgment part', () => {
        assert.deepEqual(new DesignEvaluators().all().map((evaluator) => `${evaluator.constraintId}:${evaluator.kind}`), ['SD-01:evidence', 'SD-03:evidence', 'SD-05:evidence', 'SD-05:mechanical', 'SD-06:evidence', 'SD-08:evidence', 'SD-09:evidence']);
        const manifest = JSON.parse(readFileSync(new URL('../../data/constraints.json', import.meta.url), 'utf8')) as { constraints: Array<{ id: string; kinds: Array<string> }> };
        for (const id of ['SD-01', 'SD-03', 'SD-08', 'SD-09']) {
            assert.ok(manifest.constraints.find((constraint) => constraint.id === id)?.kinds.includes('judgment'), id);
        }
        const template = readFileSync(new URL('../../../milestones/02-system-design/_templates/system-design.template.md', import.meta.url), 'utf8');
        for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) {
            assert.match(template, new RegExp(`^## ${number}\\. `, 'm'), `template §${number}`);
        }
    });
});

describe('G1 — the shapes the Design gate reads', () => {
    // G1-UNIT-TST-02
    it('G1-UNIT-TST-02: SD-01 accepts an invariant two components guard together, each of them a §1 component', () => {
        const host = hostRepo('feature/news-feed');
        mkdirSync(dirname(join(host, DESIGN_PATH)), { recursive: true });
        writeFileSync(join(host, DESIGN_PATH), designDoc().replace('| a draft never reaches a feed | FeedBuilder |', '| a draft never reaches a feed | FeedBuilder + ArticleStore |'));
        commit(host, 'Created the system design');
        assert.deepEqual(check(host, 'SD-01'), { verdict: 'GatePassed', detail: '' });
        writeFileSync(join(host, DESIGN_PATH), designDoc().replace('| a draft never reaches a feed | FeedBuilder |', '| a draft never reaches a feed | FeedBuilder, Moderator |'));
        assert.match(check(host, 'SD-01').detail, /guarded by Moderator, which is not a component in §1/);
    });
});
