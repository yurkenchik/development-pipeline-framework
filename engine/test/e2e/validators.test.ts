import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hostRepo, openRun, pipeline } from '../support/hostRepo.ts';
import { REQUIREMENTS_PATH, requirementsWithRounds, writeDoc } from '../support/requirementsDoc.ts';
import { requirementsWorkspace } from '../support/workspaceDocs.ts';

const V1_CHECKS = ['RC-01', 'RC-02', 'RC-03', 'RC-04', 'RC-09', 'RC-10', 'RC-11', 'RC-14', 'RC-15', 'RC-16'];

describe('VAL-BR-01 — the Requirements gate checks what a script can check (slice V1)', () => {
    // VAL-FR-01-E2E-TST-01
    it('VAL-FR-01-E2E-TST-01: a template-shaped doc passes every V1 check; a broken one fails with the file and line, twice the same', () => {
        const host = hostRepo('feature/news-feed');
        requirementsWithRounds(host);
        openRun(host);
        for (const id of ['RC-03', 'RC-10', 'RC-11', 'RC-14', 'RC-15', 'RC-16']) {
            assert.equal(pipeline(host, 'judge', id, '--pass').status, 0, `${id} keeps its judgment part (OP-V3)`);
        }
        const report = pipeline(host, 'gate').stdout;
        for (const id of V1_CHECKS) {
            assert.match(report, new RegExp(`${id} .* GatePassed`), id);
        }
        assert.doesNotMatch(report, /RC-(0[1-4]|09|1[0-6]) .*validator not built/);

        const content = readFileSync(join(host, REQUIREMENTS_PATH), 'utf8');
        writeDoc(host, content.replace('- **Tests:** `NEWS-BR-01-E2E-TST-01`\n', ''));
        const broken = pipeline(host, 'gate').stdout;
        assert.match(broken, /RC-04 .* GateFailed +docs\/news-feed\/REQUIREMENTS\.md:16 NEWS-BR-01: Tests is missing/);
        const verdicts = (text: string): string => text.split('\n').filter((line) => !line.startsWith('(report:')).join('\n');
        assert.equal(verdicts(pipeline(host, 'gate').stdout), verdicts(broken), 'VAL-BR-03 — same input, same verdicts');
    });
});

describe('VAL-BR-01 — Requirements and its documentation pass, walked for real (slices V1 + V2)', () => {
    // VAL-FR-04-E2E-TST-01
    it('VAL-FR-04-E2E-TST-01: a workspace written in the room passes the gate and the documentation pass; nothing Blocking or Should-fix is "validator not built"', () => {
        const host = hostRepo('feature/news-feed');
        openRun(host);
        requirementsWorkspace(host);
        const evidence = join(host, '.pipeline', 'evidence', 'feature--news-feed', 'requirements-compliance');
        mkdirSync(evidence, { recursive: true });
        writeFileSync(join(evidence, 'open-questions.md'), '- Do editors approve twice? — resolved: once\n');
        for (const id of ['RC-03', 'RC-05', 'RC-10', 'RC-11', 'RC-12', 'RC-13', 'RC-14', 'RC-15', 'RC-16', 'DM-04', 'DM-07', 'DM-08', 'DM-09', 'DM-10']) {
            assert.equal(pipeline(host, 'judge', id, '--pass').status, 0, id);
        }
        // FW-DEC-46 — the two re-validation rounds are the human's confirmation: one short, and the room stays closed.
        const reviewed = readFileSync(join(host, REQUIREMENTS_PATH), 'utf8');
        writeDoc(host, reviewed.replace('R1 ✅ · R2 ✅', 'R1 ✅ · R2 ⏳'));
        assert.match(pipeline(host, 'gate').stdout, /RC-09 .* GateFailed/);
        writeDoc(host, reviewed);
        const requirements = pipeline(host, 'gate');
        assert.equal(requirements.status, 0, requirements.stdout);
        assert.doesNotMatch(requirements.stdout, /RC-07|narration/);
        assert.equal(existsSync(join(host, '.pipeline', 'attestations', 'feature--news-feed', 'requirements-compliance')), false, 'the human wrote no file');
        const advance = pipeline(host, 'advance');
        const reports = readdirSync(join(host, '.pipeline', 'runs', 'feature--news-feed')).sort();
        const documentation = readFileSync(join(host, '.pipeline', 'runs', 'feature--news-feed', reports.filter((name) => name.includes('DocumentationMaintenance')).pop() ?? ''), 'utf8');
        for (const id of ['DM-01', 'DM-02', 'DM-03', 'DM-04', 'DM-05', 'DM-07', 'DM-08', 'DM-10']) {
            assert.match(documentation, new RegExp(`${id} .* GatePassed`), `${id}\n${documentation}`);
        }
        assert.match(documentation, /DM-06 .* n\/a +full run only/);
        assert.doesNotMatch(documentation, /DM-(0\d|10) .*validator not built/);
        assert.equal(advance.status, 0, advance.stdout + advance.stderr);
        assert.equal(JSON.parse(pipeline(host, 'status', '--json').stdout).room, 'design');
    });
});
