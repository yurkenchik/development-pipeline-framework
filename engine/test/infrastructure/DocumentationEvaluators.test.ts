import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckKind } from '../../src/domain/CheckKind.ts';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import type { KindResult } from '../../src/domain/KindResult.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import { DocumentationEvaluators } from '../../src/infrastructure/evaluators/DocumentationEvaluators.ts';
import { DEFAULT_PROFILE } from '../support/FixedProfileSource.ts';
import { hostRepo } from '../support/hostRepo.ts';
import { commit } from '../support/requirementsDoc.ts';
import { loadRoomModel } from '../support/roomModel.ts';
import { WORKSPACE, editFragment, mergeAndBranch, requirementsWorkspace, writeFragment } from '../support/workspaceDocs.ts';

const evaluators = new DocumentationEvaluators(loadRoomModel()).all();

interface RunShape {
    readonly room?: string;
    readonly roomEnteredAt?: string;
    readonly full?: boolean;
    readonly base?: string;
}

function check(host: string, id: string, kind: CheckKind, shape: RunShape = {}): KindResult {
    const evaluator = evaluators.find((candidate) => candidate.constraintId === id && candidate.kind === kind);
    assert.ok(evaluator !== undefined, `${id} ${kind} is built`);
    const run = { room: shape.room ?? 'requirements', roomEnteredAt: shape.roomEnteredAt ?? '2000-01-01T00:00:00.000Z', ladder: ['requirements', 'design', 'architecture', 'testing', 'final'] } as unknown as RunSnapshot;
    const context: EvaluationContext = { hostRoot: host, branchSlug: 'feature--news-feed', run, docsHome: 'docs', full: shape.full ?? false, profile: DEFAULT_PROFILE, ...(shape.base === undefined ? {} : { base: shape.base }) };
    return evaluator.evaluate(context);
}

describe('VAL-FR-04 — workspace shape (DM-01, DM-02, DM-04, DM-07, DM-08)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        requirementsWorkspace(host);
    });

    // VAL-FR-04-UNIT-TST-01
    it('VAL-FR-04-UNIT-TST-01: DM-01 — the README has a status, a ## Files map of exactly what is there, and a dated ## History', () => {
        assert.equal(check(host, 'DM-01', 'mechanical').verdict, 'GatePassed');
        writeFragment(host, 'notes.md', '# notes');
        rmSync(join(host, WORKSPACE, 'CONTEXT.md'));
        editFragment(host, 'README.md', '- 2026-12-08: workspace created. NEWS-1', '- workspace created');
        const result = check(host, 'DM-01', 'mechanical');
        assert.equal(result.verdict, 'GateFailed');
        assert.match(result.detail, /docs\/news-feed: notes\.md is in the workspace but not in ## Files/);
        assert.match(result.detail, /CONTEXT\.md is listed in ## Files but absent/);
        assert.match(result.detail, /## History has no dated line/);
        const empty = hostRepo('feature/other');
        assert.match(check(empty, 'DM-01', 'mechanical').detail, /no documentation workspace under docs\/ changed on this branch/);
    });

    // VAL-FR-04-UNIT-TST-02
    it('VAL-FR-04-UNIT-TST-02: DM-02 — no iteration folders or versioned copies; dates only in reviews/', () => {
        assert.equal(check(host, 'DM-02', 'mechanical').verdict, 'GatePassed');
        writeFragment(host, 'v2/REQUIREMENTS.md', 'x');
        writeFragment(host, 'core-design-old.md', 'x');
        writeFragment(host, '2026-12-08-notes.md', 'x');
        writeFragment(host, 'reviews/2026-12-08-security.md', 'x');
        const detail = check(host, 'DM-02', 'mechanical').detail;
        assert.match(detail, /v2\/REQUIREMENTS\.md: an iteration folder or versioned copy/);
        assert.match(detail, /core-design-old\.md: an iteration folder or versioned copy/);
        assert.match(detail, /2026-12-08-notes\.md: a dated name outside reviews\//);
        assert.doesNotMatch(detail, /security/);
    });

    // VAL-FR-04-UNIT-TST-03
    it('VAL-FR-04-UNIT-TST-03: DM-04 — sections of claim-bearing fragments with no provenance mark are listed for judgment', () => {
        assert.equal(check(host, 'DM-04', 'mechanical').verdict, 'GatePassed');
        editFragment(host, 'BUSINESS_ANALYSIS.md', '| latency | 200 ms p95 | readers leave slow feeds — ASSUMED ⏳ |', '| latency | 200 ms p95 | readers leave slow feeds |');
        const result = check(host, 'DM-04', 'mechanical');
        assert.equal(result.verdict, 'NeedsConsideration');
        assert.match(result.detail, /BUSINESS_ANALYSIS\.md:\d+ "5\. Non-functional requirements" has no provenance mark/);
    });

    // VAL-FR-04-UNIT-TST-04
    it('VAL-FR-04-UNIT-TST-04: DM-07 — slot names, kebab-case, no loose files, a metadata header on every fragment', () => {
        assert.equal(check(host, 'DM-07', 'mechanical').verdict, 'GatePassed');
        writeFragment(host, 'Notes_Final.md', 'x');
        writeFragment(host, 'GLOSSARY.md', 'x');
        writeFileSync(join(host, 'docs', 'loose.md'), 'x');
        editFragment(host, 'CONTEXT.md', ' · **Last updated by:** Ana', '');
        const detail = check(host, 'DM-07', 'mechanical').detail;
        assert.match(detail, /Notes_Final\.md is not kebab-case/);
        assert.match(detail, /GLOSSARY\.md is not one of the UPPER-CASE slots/);
        assert.match(detail, /docs\/loose\.md is a loose file outside any workspace/);
        assert.match(detail, /CONTEXT\.md: metadata header lacks Last updated by/);
    });

    // VAL-FR-04-UNIT-TST-05
    it('VAL-FR-04-UNIT-TST-05: DM-08 — business analysis, ADRs, blockers and reviews keep their shape', () => {
        assert.equal(check(host, 'DM-08', 'mechanical').verdict, 'GatePassed');
        editFragment(host, 'BUSINESS_ANALYSIS.md', '- **Out of scope:** comments.\n', '');
        editFragment(host, 'BLOCKERS.md', '| PARKED until the editors answer | Ana |', '| PARKED | |');
        writeFragment(host, 'adr/0001-feed-cache.md', '---\nstatus: accepted\n---\n\n# 0001 — Feed cache\n');
        writeFragment(host, 'adr/README.md', '# ADRs\n');
        writeFragment(host, 'reviews/2026-12-08-security.md', '# Security review\n\n### F-01 🔴 — open endpoint\n- **Evidence:** api.ts:3 `VERIFIED`\n');
        const detail = check(host, 'DM-08', 'mechanical').detail;
        assert.match(detail, /BUSINESS_ANALYSIS\.md: §6 states no Out of scope/);
        assert.match(detail, /BLOCKERS\.md:\d+ NEWS-BTL-01: no Owner/);
        assert.match(detail, /BLOCKERS\.md:\d+ NEWS-BTL-01: PARKED needs its trigger/);
        assert.match(detail, /adr\/0001-feed-cache\.md: front matter has no date/);
        assert.match(detail, /adr\/0001-feed-cache\.md is not listed in adr\/README\.md/);
        assert.match(detail, /reviews\/2026-12-08-security\.md F-01: no Consequence/);
    });

    // VAL-FR-04-UNIT-TST-05 (a review is frozen once written)
    it('VAL-FR-04-UNIT-TST-05: DM-08 — a review edited after it was committed fails', () => {
        const review = '# Security review\n\n### F-01 🔴 — open endpoint\n- **Evidence:** api.ts:3 `VERIFIED`\n- **Consequence:** anyone reads drafts\n- **Fix direction:** auth\n';
        writeFragment(host, 'reviews/2026-12-08-security.md', review);
        editFragment(host, 'README.md', '| `DECISIONS.md` | DECISIONS.md |', '| `DECISIONS.md` | DECISIONS.md |\n| `reviews/` | reviews |');
        commit(host, 'Added the security review');
        assert.equal(check(host, 'DM-08', 'mechanical').verdict, 'GatePassed');
        writeFragment(host, 'reviews/2026-12-08-security.md', review.replace('auth', 'auth — DONE'));
        assert.match(check(host, 'DM-08', 'mechanical').detail, /reviews\/2026-12-08-security\.md was edited after it was written — reviews are frozen/);
    });
});

describe('VAL-FR-05 — docs history (DM-03, DM-05, DM-10) and the as-built reconciliation (DM-06)', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        requirementsWorkspace(host);
    });

    // VAL-FR-05-UNIT-TST-01
    it('VAL-FR-05-UNIT-TST-01: DM-03 — a decided row and an accepted ADR never change against the base; new rows are fine', () => {
        writeFragment(host, 'adr/0001-feed-cache.md', '---\nstatus: accepted\ndate: 2026-12-08\n---\n\n# 0001 — Feed cache\n\n## Decision\n\nCache per reader. VERIFIED\n');
        commit(host, 'Accepted ADR 0001');
        editFragment(host, 'DECISIONS.md', 'filter drafts in the query', 'filter drafts in the view');
        assert.equal(check(host, 'DM-03', 'mechanical').verdict, 'GatePassed', 'nothing is decided until it reaches the base');
        editFragment(host, 'DECISIONS.md', 'filter drafts in the view', 'filter drafts in the query');
        mergeAndBranch(host, 'improvement/news-feed-2');
        editFragment(host, 'DECISIONS.md', '| NEWS-DEC-01 | 2026-12-08 | filter drafts in the query |', '| NEWS-DEC-01 | 2026-12-08 | filter drafts in the view |');
        editFragment(host, 'adr/0001-feed-cache.md', 'Cache per reader.', 'Cache globally.');
        const changed = check(host, 'DM-03', 'mechanical');
        assert.equal(changed.verdict, 'GateFailed');
        assert.match(changed.detail, /DECISIONS\.md: decided row NEWS-DEC-01 was changed — add a superseding row instead/);
        assert.match(changed.detail, /adr\/0001-feed-cache\.md: accepted ADR body was changed — only its status may change/);

        editFragment(host, 'DECISIONS.md', 'filter drafts in the view', 'filter drafts in the query');
        editFragment(host, 'adr/0001-feed-cache.md', 'Cache globally.', 'Cache per reader.');
        editFragment(host, 'adr/0001-feed-cache.md', 'status: accepted', 'status: superseded-by 0002');
        editFragment(host, 'DECISIONS.md', '| NEWS-FR-01 | OWNER-STATED | NEWS-1 |', '| NEWS-FR-01 | OWNER-STATED | NEWS-1 |\n| NEWS-DEC-02 | 2026-12-09 | cache per reader | speed | x | y | supersedes NEWS-DEC-01 | VERIFIED | NEWS-2 |');
        assert.equal(check(host, 'DM-03', 'mechanical').verdict, 'GatePassed', 'a new row and a status change are allowed');
    });

    // VAL-FR-05-UNIT-TST-02
    it('VAL-FR-05-UNIT-TST-02: DM-05 — every fragment due for the room was created or changed since the room opened', () => {
        assert.equal(check(host, 'DM-05', 'mechanical').verdict, 'GatePassed');
        const late = check(host, 'DM-05', 'mechanical', { roomEnteredAt: '2999-01-01T00:00:00.000Z' });
        assert.equal(late.verdict, 'GateFailed');
        assert.match(late.detail, /BUSINESS_ANALYSIS\.md is due in Requirements but unchanged since the room opened/);
        editFragment(host, 'CONTEXT.md', 'A piece a reader', 'A piece every reader');
        assert.doesNotMatch(check(host, 'DM-05', 'mechanical', { roomEnteredAt: '2999-01-01T00:00:00.000Z' }).detail, /CONTEXT\.md/, 'an uncommitted change counts');
        const design = check(host, 'DM-05', 'mechanical', { room: 'design' });
        assert.match(design.detail, /core-design\.md is due in Design but missing/);
        assert.match(design.detail, /happy-path\.md is due in Design but missing/);
    });

    // VAL-FR-05-UNIT-TST-03
    it('VAL-FR-05-UNIT-TST-03: DM-10 — a History line per change, current dates, code citations that resolve', () => {
        assert.equal(check(host, 'DM-10', 'mechanical').verdict, 'GatePassed');
        mkdirSync(join(host, 'src'), { recursive: true });
        writeFileSync(join(host, 'src', 'feed.ts'), 'export const feed = 1;\n');
        editFragment(host, 'CONTEXT.md', 'A piece a reader can read once published.', 'A piece a reader can read once published (`src/feed.ts:1`, `src/gone.ts`, `src/feed.ts:9`).');
        editFragment(host, 'CONTEXT.md', '**Last updated at:** 2026-12-08', '**Last updated at:** 2026-12-10');
        const detail = check(host, 'DM-10', 'mechanical').detail;
        assert.match(detail, /CONTEXT\.md cites src\/gone\.ts, which does not exist/);
        assert.match(detail, /CONTEXT\.md cites src\/feed\.ts:9, past the end of the file \(1 lines\)/);
        assert.match(detail, /README\.md Last updated at 2026-12-08 is older than CONTEXT\.md \(2026-12-10\)/);

        const fresh = hostRepo('feature/news-feed');
        requirementsWorkspace(fresh);
        mergeAndBranch(fresh, 'improvement/news-feed-2');
        editFragment(fresh, 'CONTEXT.md', 'A piece a reader', 'A piece every reader');
        const stale = check(fresh, 'DM-10', 'mechanical').detail;
        assert.match(stale, /docs\/news-feed: fragments changed on this branch but README ## History has no new line/);
        assert.match(stale, /CONTEXT\.md changed on this branch but its Last updated at is still 2026-12-08/);
    });

    // VAL-FR-05-UNIT-TST-04
    it('VAL-FR-05-UNIT-TST-04: DM-06 — the reconciliation lists every as-built claim and requirement, each with code or run evidence (full run)', () => {
        writeFragment(host, 'AS-BUILT.md', ['> **Status:** as-built · **Feature:** NEWS · **Fragment:** AS-BUILT.', '> **Created:** 2026-12-08 · **Last updated at:** 2026-12-08 · **Last updated by:** Ana', '',
            '# News Feed — As Built', '', '## 1. Behaviour', '', '| Behaviour | Where (code citation) | Provenance |', '|-----------|-----------------------|------------|',
            '| drafts are filtered in the query | `src/feed.ts:1` | VERIFIED 2026-12-08 |', '| the feed is cached | `src/cache.ts:4` | VERIFIED 2026-12-08 |', ''].join('\n'));
        const evidence = join(host, '.pipeline', 'evidence', 'feature--news-feed', 'documentation-maintenance');
        const missing = check(host, 'DM-06', 'evidence', { full: true });
        assert.equal(missing.verdict, 'GateFailed');
        assert.match(missing.detail, /\.pipeline\/evidence\/feature--news-feed\/documentation-maintenance\/reconciliation\.md missing/);
        mkdirSync(evidence, { recursive: true });
        writeFileSync(join(evidence, 'reconciliation.md'), ['| Claim | Evidence |', '|-------|----------|', '| drafts are filtered in the query | src/feed.ts:1 |',
            '| NEWS-BR-01 | run-007 green |', '| NEWS-FR-01 | |', ''].join('\n'));
        const partial = check(host, 'DM-06', 'evidence', { full: true }).detail;
        assert.match(partial, /"the feed is cached" is not reconciled/);
        assert.match(partial, /NEWS-FR-01 has no evidence \(file:line, a run, or a standing warning\)/);
    });

    function asBuilt(...claims: Array<string>): string {
        return ['# News Feed — As Built', '', '| Behaviour | Where (code citation) | Provenance |', '|-----------|-----------------------|------------|',
            ...claims.map((claim) => `| ${claim} | \`src/feed.ts:1\` | VERIFIED 2026-12-08 |`), ''].join('\n');
    }

    function reconcile(...claims: Array<string>): void {
        const evidence = join(host, '.pipeline', 'evidence', 'feature--news-feed', 'documentation-maintenance');
        mkdirSync(evidence, { recursive: true });
        writeFileSync(join(evidence, 'reconciliation.md'), ['| Claim | Evidence |', '|-------|----------|', ...claims.map((claim) => `| ${claim} | src/feed.ts:1 |`), ''].join('\n'));
    }

    // B16-UNIT-TST-01
    it('B16-UNIT-TST-01: DM-06 — a claim or requirement added after a finished run leaves that run green; the branch that adds it must reconcile it', () => {
        const sha = (...args: Array<string>): string => execFileSync('git', ['rev-parse', ...args], { cwd: host, encoding: 'utf8' }).trim();
        const start = sha('main');
        writeFragment(host, 'AS-BUILT.md', asBuilt('drafts are filtered in the query'));
        reconcile('drafts are filtered in the query', 'NEWS-BR-01', 'NEWS-FR-01');
        commit(host, 'Reconciled the docs');
        const finished = { full: true, base: `${start}..${sha('HEAD')}` };
        assert.deepEqual(check(host, 'DM-06', 'evidence', finished), { verdict: 'GatePassed', detail: '' });

        mergeAndBranch(host, 'improvement/news-feed-2');
        writeFragment(host, 'AS-BUILT.md', asBuilt('drafts are filtered in the query', 'the feed is cached'));
        editFragment(host, 'REQUIREMENTS.md', '## 3. Decisions', '### NEWS-FR-02: The feed is cached\n- **Acceptance:** one query a minute.\n\n## 3. Decisions');
        commit(host, 'Cached the feed');
        assert.deepEqual(check(host, 'DM-06', 'evidence', finished), { verdict: 'GatePassed', detail: '' }, 'the finished run');
        const current = check(host, 'DM-06', 'evidence', { full: true });
        assert.equal(current.verdict, 'GateFailed');
        assert.match(current.detail, /"the feed is cached" is not reconciled/);
        assert.match(current.detail, /NEWS-FR-02 is not reconciled/);

        reconcile('NEWS-BR-01', 'NEWS-FR-01');
        assert.match(check(host, 'DM-06', 'evidence', finished).detail, /"drafts are filtered in the query" is not reconciled/, 'a finished run still answers for its own claims');
    });

    // B17-UNIT-TST-01
    it('B17-UNIT-TST-01: DM-06 — a claim with backticks, written the same way in both files, is reconciled', () => {
        writeFragment(host, 'AS-BUILT.md', asBuilt('`start.sh` runs the seeder'));
        reconcile('`start.sh` runs the seeder', 'NEWS-BR-01', 'NEWS-FR-01');
        assert.deepEqual(check(host, 'DM-06', 'evidence', { full: true }), { verdict: 'GatePassed', detail: '' });
        reconcile('NEWS-BR-01', 'NEWS-FR-01');
        assert.match(check(host, 'DM-06', 'evidence', { full: true }).detail, /"`start\.sh` runs the seeder" is not reconciled/);
    });
});

describe('VAL-BR-02 — the V2 checks claim only what they prove', () => {
    // VAL-BR-02-UNIT-TST-01 (V2)
    it('VAL-BR-02-UNIT-TST-01: the built DM checks, and the judgment each partial one leaves, named in the constraint text', () => {
        assert.deepEqual(evaluators.map((evaluator) => `${evaluator.constraintId}:${evaluator.kind}`), [
            'DM-01:mechanical', 'DM-02:mechanical', 'DM-03:mechanical', 'DM-04:mechanical', 'DM-05:mechanical', 'DM-06:evidence', 'DM-07:mechanical', 'DM-08:mechanical', 'DM-10:mechanical',
        ]);
        const constraints = readFileSync(new URL('../../../milestones/04-documentation-maintenance/CONSTRAINTS.md', import.meta.url), 'utf8');
        assert.match(constraints, /\| DM-07 \|.*judgment \(`DOC-001`/);
        assert.match(constraints, /\| DM-08 \|.*judgment \(`DOC-009`/);
        assert.match(constraints, /\| DM-10 \|.*judgment \(`DOC-024`/);
        assert.match(constraints, /documentation-maintenance\/reconciliation\.md/);
    });
});
