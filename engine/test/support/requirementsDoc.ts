import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { git } from './hostRepo.ts';

// VAL-FR-01..03 — a REQUIREMENTS.md in the shape of milestones/01-requirements-compliance/_templates/REQUIREMENTS.template.md.
// `marks` fills every re-validation round (✅ passed, ⏳ pending).
export function requirementsDoc(code = 'NEWS', marks: '✅' | '⏳' = '✅'): string {
    return [
        `# News Feed — Requirements`,
        '',
        `- **Feature Code:** \`${code}\``,
        '- **Author / owner:** Ana (editor-in-chief)',
        '- **Status:** draft',
        '- **Last updated at:** 2026-12-08',
        '',
        '---',
        '',
        '## 0. Summary',
        '',
        'Readers see only published articles in their feed.',
        '',
        `## 1. Business Requirements (\`${code}-BR-NN\`)`,
        '',
        `### ${code}-BR-01: Readers see published articles only`,
        'A reader trusts the feed because drafts never leak into it.',
        "- **Acceptance:** a draft article never appears in any reader's feed.",
        '- **Predicted outcome:** draft leaks reported · 3 per month · 0 · 90 days · any leak report',
        `- **Tests:** \`${code}-BR-01-E2E-TST-01\``,
        `- **Linked to:** \`${code}-DEC-01\``,
        `- **Re-validation:** R1 ${marks} · R2 ${marks} · R3 —`,
        '',
        `## 2. Technical / Functional Requirements (\`${code}-FR-NN\`)`,
        '',
        `### ${code}-FR-01: The feed filters by status`,
        'The feed query returns only articles whose status is published.',
        '- **Acceptance:** the feed returns no draft article, under 200 ms at p95.',
        '- **Predicted property:** p95 < 200 ms · falsified by a draft in any response',
        `- **Tests:** \`${code}-FR-01-UNIT-TST-01\`, \`${code}-FR-01-INT-TST-01\``,
        `- **Linked to:** \`${code}-DEC-01\`, \`${code}-BR-01\``,
        `- **Re-validation:** R1 ${marks} · R2 ${marks}`,
        '',
        `## 3. Decisions (\`${code}-DEC-NN\`)`,
        '',
        '| ID | Date | Decision | Chosen | Rejected | Reversible? |',
        '|----|------|----------|--------|----------|:-----------:|',
        `| \`${code}-DEC-01\` | 2026-12-08 | Where drafts are filtered | in the query | in the view | two-way |`,
        '',
        `## 4. Bottlenecks & risks (\`${code}-BTL-NN\`)`,
        '',
        '| ID | Risk / constraint | Severity | Owner | Status |',
        '|----|-------------------|----------|-------|--------|',
        '',
        '## 5. Re-validation ledger',
        '',
        '| Requirement | R1 Value | R2 Feasibility | R3 Adversarial | State |',
        '|-------------|:--------:|:--------------:|:--------------:|-------|',
        `| \`${code}-BR-01\` | ${marks} | ${marks} | — | Ready |`,
        `| \`${code}-FR-01\` | ${marks} | ${marks} | — | Ready |`,
        '',
        '## 6. Production-ready gate',
        '',
        '| Axis | Score | ≥95%? |',
        '|------|:-----:|:-----:|',
        '',
    ].join('\n');
}

export const REQUIREMENTS_PATH = 'docs/news-feed/REQUIREMENTS.md';

export function writeDoc(host: string, content: string, path = REQUIREMENTS_PATH): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

export function commit(host: string, message: string): void {
    git(host, 'add', '-A');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', message);
}

// RC-09 — rounds are recorded after the text they re-validate: written pending, then marked in a later change.
export function requirementsWithRounds(host: string, code = 'NEWS', path = REQUIREMENTS_PATH): void {
    writeDoc(host, requirementsDoc(code, '⏳'), path);
    commit(host, `Created ${code} requirements`);
    writeDoc(host, requirementsDoc(code, '✅'), path);
    commit(host, `Recorded ${code} re-validation rounds`);
}
