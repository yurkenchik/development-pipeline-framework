import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { git } from './hostRepo.ts';
import { commit, requirementsDoc } from './requirementsDoc.ts';

// VAL-FR-04 / VAL-FR-05 — a capability workspace as Milestone 1 leaves it, every fragment in its template's shape.
export const WORKSPACE = 'docs/news-feed';

function banner(fragment: string, status = 'draft'): Array<string> {
    return [
        `> **Status:** ${status} · **Feature:** NEWS · **Fragment:** ${fragment}.`,
        '> **Created:** 2026-12-08 · **Last updated at:** 2026-12-08 · **Last updated by:** Ana',
        '',
    ];
}

export function readme(files: ReadonlyArray<string> = ['BUSINESS_ANALYSIS.md', 'REQUIREMENTS.md', 'CONTEXT.md', 'BLOCKERS.md', 'DECISIONS.md'], lastUpdated = '2026-12-08'): string {
    return [
        '# News Feed — Capability Workspace',
        '',
        '| Field | Value |',
        '|---|---|',
        '| **Status** | designing — 2026-12-08 |',
        '| **Feature code** | `NEWS` |',
        '| **Owning repo(s)** | news-api |',
        `| **Last updated at** | ${lastUpdated} |`,
        '',
        '## What this capability is',
        '',
        'Readers see only published articles in their feed. OWNER-STATED',
        '',
        '## Files',
        '',
        '| File | Purpose |',
        '|------|---------|',
        '| `README.md` | Entry point: status, this file map, History |',
        ...files.map((file) => `| \`${file}\` | ${file} |`),
        '',
        '## History',
        '',
        '- 2026-12-08: workspace created. NEWS-1',
        '',
    ].join('\n');
}

export const FRAGMENTS: Readonly<Record<string, string>> = {
    'CONTEXT.md': [...banner('CONTEXT'), '# News Feed — Ubiquitous Language', '', '| Term | Definition |', '|------|------------|',
        '| **Article** | A piece a reader can read once published. OWNER-STATED |', ''].join('\n'),
    'BLOCKERS.md': [...banner('BLOCKERS'), '# News Feed — Blockers, Risks, Open Questions', '', '## 1. Blockers (gate design, build, or go-live)', '',
        '| ID | Blocker | Blocks | Impact | Mitigation / next step | Owner | Status |',
        '|----|---------|--------|--------|------------------------|-------|--------|',
        '| NEWS-BTL-01 | Editor approval flow unknown | build | drafts leak | PARKED until the editors answer | Ana | open |', '',
        '## 2. Risks', '', '| ID | Risk | Likelihood · impact | Mitigation | Provenance |', '|----|------|---------------------|------------|------------|',
        '| NEWS-BTL-02 | Feed slow under load | med · high | cache per reader | ASSUMED ⏳ |', '',
        '## 3. Open questions', '', '| ID | Question | Asked of | Recommendation | Owner | Status |', '|----|----------|----------|----------------|-------|--------|',
        '| NEWS-Q-01 | Do editors approve twice? | owner | approve once | Ana | open |', ''].join('\n'),
    'BUSINESS_ANALYSIS.md': [...banner('BUSINESS_ANALYSIS'), '# News Feed — Business Analysis', '', '## 1. Actors', '',
        '| Actor | Kind (human / system / scheduler) | Goal | Rights |', '|-------|-----------------------------------|------|--------|',
        '| Reader | human | read the news | read published articles |', '', 'OWNER-STATED', '',
        '## 2. Use cases', '', '| ID | Use case | Primary actor | Trigger | Outcome | Requirement(s) |', '|----|----------|---------------|---------|---------|----------------|',
        '| UC-01 | read the feed | Reader | opens the app | sees published articles | NEWS-BR-01 |', '', 'OWNER-STATED', '',
        '## 3. Acceptance criteria (Given / When / Then)', '', '### UC-01 — read the feed',
        '- **Given** a draft and a published article **When** the reader opens the feed **Then** only the published one shows. OWNER-STATED', '',
        '## 4. Business rules', '', '| ID | Rule | Source |', '|----|------|--------|', '| BRU-01 | drafts are never public | OWNER-STATED 2026-12-08 |', '',
        '## 5. Non-functional requirements', '', '| Quality | Target | Why |', '|---------|--------|-----|', '| latency | 200 ms p95 | readers leave slow feeds — ASSUMED ⏳ |', '',
        '## 6. Scope boundaries', '', '- **In scope:** the reader feed. OWNER-STATED', '- **Out of scope:** comments.', '- **Deferred:** push alerts, until readers ask.', ''].join('\n'),
    'DECISIONS.md': [...banner('DECISIONS', 'living log — append only, never rewrite history'), '# News Feed — Decisions', '', '## 1. Decision log', '',
        '| ID | Date | Decision (what) | Why | Impact | Alternatives rejected | Implements / supersedes | Provenance | Ticket |',
        '|----|------|-----------------|-----|--------|-----------------------|-------------------------|------------|--------|',
        '| NEWS-DEC-01 | 2026-12-08 | filter drafts in the query | one place to get it right | the view never filters | filter in the view | NEWS-FR-01 | OWNER-STATED | NEWS-1 |', '',
        '## 2. Open questions', '', '| ID | Question | Recommendation | Owner | Status |', '|----|----------|----------------|-------|--------|', ''].join('\n'),
};

export function writeFragment(host: string, name: string, content: string): void {
    const path = join(host, WORKSPACE, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
}

export function editFragment(host: string, name: string, from: string, to: string): void {
    const path = join(host, WORKSPACE, name);
    const content = readFileSync(path, 'utf8');
    if (!content.includes(from)) {
        throw new Error(`${name} has no "${from}"`);
    }
    writeFileSync(path, content.replace(from, to));
}

// The whole Milestone 1 workspace, committed; REQUIREMENTS.md rounds recorded in a later change (RC-09).
export function requirementsWorkspace(host: string): void {
    for (const [name, content] of Object.entries(FRAGMENTS)) {
        writeFragment(host, name, content);
    }
    writeFragment(host, 'README.md', readme());
    writeFragment(host, 'REQUIREMENTS.md', requirementsDoc('NEWS', '⏳'));
    commit(host, 'Created the NEWS workspace');
    writeFragment(host, 'REQUIREMENTS.md', requirementsDoc('NEWS', '✅'));
    commit(host, 'Recorded NEWS re-validation rounds');
}

// OP-V4 — the branch is merged to main, and the next branch starts from there: main's docs become the base.
export function mergeAndBranch(host: string, next: string): void {
    const current = 'feature/news-feed';
    git(host, 'checkout', '-q', 'main');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'merge', '-q', '--no-ff', '-m', `Merged ${current}`, current);
    git(host, 'checkout', '-q', '-b', next);
}
