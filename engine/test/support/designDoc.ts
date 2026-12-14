import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// VAL-FR-06 — a system-design.md in the shape of milestones/02-system-design/_templates/system-design.template.md, and the six
// validation-pass records in the shape of validation-pass.template.md.
export const DESIGN_PATH = 'docs/news-feed/system-design.md';
export const PASSES: ReadonlyArray<string> = ['approach-conformance', 'pattern-fit', 'component-fit', 'boundary-integrity', 'invariant-safety', 'blast-radius'];

export function designDoc(): string {
    return [
        '> **Status:** draft · **Created:** 2026-12-09 · **Last updated at:** 2026-12-09 · **Last updated by:** Ana',
        '> **Feature:** NEWS · **Fragment:** system-design.',
        '',
        '# News Feed — System Design',
        '',
        '## 1. Component map — SD-01',
        '',
        '| Component | Responsibility (one sentence, no "and") | Design approach | New / changed / reused | Provenance |',
        '|-----------|------------------------------------------|-----------------|------------------------|------------|',
        '| FeedBuilder | builds a reader’s feed | Layered / hexagonal (DDD) | new | OWNER-STATED |',
        '| ArticleStore | stores articles | CRUD / thin | reused | VERIFIED |',
        '',
        '## 2. Boundaries, dependencies and features — SD-01, SD-05',
        '',
        '**Boundaries** (trust, ownership, transport)',
        '',
        '| Boundary | Between | Kind (trust / ownership / transport) | Handled by (validation, mapping, failure story) |',
        '|----------|---------|--------------------------------------|-------------------------------------------------|',
        '| reader API | reader ↔ FeedBuilder | trust | token checked at the gateway — OWNER-STATED |',
        '',
        '**External dependencies** (ISO-049)',
        '',
        '| Dependency | Needed by (component) | Failure story | Provenance |',
        '|------------|-----------------------|---------------|------------|',
        '| Postgres | ArticleStore | feed shows the last cached page | VERIFIED |',
        '',
        '**Features** (ISO-020, ISO-030, ISO-042)',
        '',
        '| Feature | Boundary (folder / module) | Flag (exactly one) | Disabled path for its data (ignore / migrate / retain) |',
        '|---------|----------------------------|--------------------|--------------------------------------------------------|',
        '| personal feed | src/main/feed | `NEWS_FEED` | retain — rows ignored while off |',
        '',
        '## 3. Data & control flow — SD-01',
        '',
        '| # | From | To | What (data / command) | Sync / async |',
        '|---|------|----|-----------------------|--------------|',
        '| 1 | FeedBuilder | ArticleStore | published articles query | sync |',
        '',
        '## 4. Invariants and their guardians — SD-01',
        '',
        '| Invariant | Guardian (a component in §1) | Held on every path because | Provenance |',
        '|-----------|------------------------------|----------------------------|------------|',
        '| a draft never reaches a feed | FeedBuilder | the only query filters status | OWNER-STATED |',
        '',
        '## 5. Effects and events — SD-08',
        '',
        '**Effect order** (ARC-087 — one row per effect of a multi-effect use-case, in order)',
        '',
        '| # | Use-case | Effect | Failure semantics if the next step crashes |',
        '|---|----------|--------|--------------------------------------------|',
        '| 1 | RefreshFeed | persist the feed | nothing sent; retried |',
        '| 2 | RefreshFeed | dispatch FeedRefreshed | consumers dedupe by feed version |',
        '',
        '**Events** (ARC-102, ARC-104)',
        '',
        '| Event | Carries (self-sufficient payload) | Contract version |',
        '|-------|-----------------------------------|------------------|',
        '| FeedRefreshed | readerId, articleIds, feed version | v1 |',
        '',
        '## 6. Seams under test — SD-06',
        '',
        '| Seam | Between | Real or faked in tests | Why the test sits here |',
        '|------|---------|------------------------|------------------------|',
        '| ArticleStore port | FeedBuilder ↔ Postgres | faked | the feed rule is the unit |',
        '',
        '## 7. Patterns & components inventory — SD-01, SD-09',
        '',
        '**Components**',
        '',
        '| Component | Responsibility | Owns (writes) / Reads | Approach | Seen at | Provenance |',
        '|-----------|----------------|-----------------------|----------|---------|------------|',
        '| ArticleStore | stores articles | owns articles | CRUD / thin | `src/main/catalog/ArticleStore.ts` | VERIFIED |',
        '',
        '**Patterns**',
        '',
        '| Concern | The project\'s pattern | Seen at | Provenance |',
        '|---------|-----------------------|---------|------------|',
        '| persistence | repository port + adapter | `src/main/catalog/` | VERIFIED |',
        '',
        '## 8. Carried forward to Architecture — SD-09',
        '',
        '- **Corrections touching layering, ports, or the model boundary** (DSN-010): none',
        '',
    ].join('\n');
}

export function passRecord(pass: string, findings = 'No findings.', verdict = 'SOUND'): string {
    return [`# Validation pass — ${pass}`, '', `- **Pass:** ${pass}`, `- **Design:** ${DESIGN_PATH} · **Run at:** 2026-12-09`, `- **Verdict:** ${verdict}`, '', '## Findings', '', findings, ''].join('\n');
}

export function writePasses(host: string, slug = 'feature--news-feed'): void {
    const folder = join(host, '.pipeline', 'evidence', slug, 'system-design');
    mkdirSync(folder, { recursive: true });
    for (const pass of PASSES) {
        writeFileSync(join(folder, `pass-${pass}.md`), passRecord(pass));
    }
}
