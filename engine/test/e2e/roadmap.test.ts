import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DESIGN_PATH, designDoc, writePasses } from '../support/designDoc.ts';
import { git, hostRepo, openRun, pipeline } from '../support/hostRepo.ts';
import { commit } from '../support/requirementsDoc.ts';
import { editFragment, readme, requirementsWorkspace, writeFragment } from '../support/workspaceDocs.ts';

const BRANCH = 'analysis/news-feed';
const SLUG = 'analysis--news-feed';

function put(host: string, path: string, content: string): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

function banner(fragment: string): Array<string> {
    return [`> **Status:** draft · **Feature:** NEWS · **Fragment:** ${fragment}.`, '> **Created:** 2026-12-09 · **Last updated at:** 2026-12-09 · **Last updated by:** Ana', ''];
}

function judge(host: string, ...ids: Array<string>): void {
    for (const id of ids) {
        assert.equal(pipeline(host, 'judge', id, '--pass').status, 0, id);
    }
}

function advance(host: string, expected: RegExp): void {
    const result = pipeline(host, 'advance');
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, expected);
}

// An analysis/ run (Requirements → Design → Final) walked for real: real git, real gates, the real git hooks.
function walkToFinal(host: string): void {
    git(host, 'checkout', '-q', 'main');
    put(host, 'src/main/catalog/ArticleStore.ts', 'export interface ArticleStore {}\n');
    commit(host, 'The article store the design cites');
    git(host, 'checkout', '-q', BRANCH);
    git(host, 'rebase', '-q', 'main');
    openRun(host);
    assert.equal(pipeline(host, 'park', 'reader polls', '--for', 'roadmap', '--by', 'human').status, 0);

    requirementsWorkspace(host);
    put(host, `.pipeline/evidence/${SLUG}/requirements-compliance/open-questions.md`, '- Do editors approve twice? — resolved: once\n');
    // A run from before v0.4.0: its narration.md (RC-07) and shared-understanding.md (RC-08) are ignored and can stay.
    put(host, `.pipeline/attestations/${SLUG}/requirements-compliance/narration.md`, 'The reader opens the feed and sees only published articles.\n');
    put(host, `.pipeline/attestations/${SLUG}/requirements-compliance/shared-understanding.md`, 'Confirmed.\n');
    judge(host, 'RC-03', 'RC-05', 'RC-10', 'RC-11', 'RC-12', 'RC-13', 'RC-14', 'RC-15', 'RC-16', 'DM-04', 'DM-07', 'DM-08', 'DM-09', 'DM-10');
    advance(host, /Now in Design/);
    assert.match(pipeline(host, 'status').stdout, /Due for this room's documentation pass: system-design\.md, core-design\.md, happy-path\.md, DECISIONS\.md, README\.md/,
        'G2 — what the documentation pass needs is known on entry, not at advance');

    put(host, DESIGN_PATH, designDoc());
    writeFragment(host, 'core-design.md', [...banner('core-design'), '# News Feed — Core Design', '', '## 1. Shape', '', 'The feed is built from published articles only. OWNER-STATED', ''].join('\n'));
    writeFragment(host, 'happy-path.md', [...banner('happy-path'), '# News Feed — Happy Path', '', '## 1. Reader opens the feed', '', 'Only published articles show. OWNER-STATED', ''].join('\n'));
    editFragment(host, 'DECISIONS.md', '| NEWS-FR-01 | OWNER-STATED | NEWS-1 |\n',
        '| NEWS-FR-01 | OWNER-STATED | NEWS-1 |\n| NEWS-DEC-02 | 2026-12-09 | build the feed in FeedBuilder | one owner | one component | build in the view | NEWS-FR-01 | OWNER-STATED | NEWS-2 |\n');
    editFragment(host, 'DECISIONS.md', '**Last updated at:** 2026-12-08', '**Last updated at:** 2026-12-09');
    writeFragment(host, 'README.md', readme(['BUSINESS_ANALYSIS.md', 'REQUIREMENTS.md', 'CONTEXT.md', 'BLOCKERS.md', 'DECISIONS.md', 'system-design.md', 'core-design.md', 'happy-path.md'], '2026-12-09')
        .replace('- 2026-12-08: workspace created. NEWS-1', '- 2026-12-08: workspace created. NEWS-1\n- 2026-12-09: system design, core design and happy path. NEWS-2'));
    commit(host, 'Wrote the design');
    // ENG-FR-20-E2E-TST-01 — no terminal, no approval; the gate says what it waits for. This run then goes on with the
    // hand-written files of an older version, which still pass (FW-DEC-45).
    assert.match(pipeline(host, 'gate').stdout, /SD-02 .*GateFailed +waiting for approval: the human runs `pipeline approve`/);
    const unattended = pipeline(host, 'approve');
    assert.equal(unattended.status, 1);
    assert.match(unattended.stderr, /^approve-needs-terminal: /);
    writePasses(host, SLUG);
    put(host, `.pipeline/attestations/${SLUG}/system-design/design-authorship.md`, 'The design is mine.\n');
    judge(host, 'SD-01', 'SD-03', 'SD-04', 'SD-07', 'SD-08', 'SD-09', 'DM-07', 'DM-08', 'DM-09', 'DM-10');
    assert.equal(pipeline(host, 'resolve', 'DM-04', '--as', 'passed', '--reason', 'the unmarked sections restate the template').status, 0);
    advance(host, /Now in Final check/);
}

describe('ENG-FR-08 · CI-FR-05 · CI-FR-14 — leftover parked items reach ROADMAP.md, and the run still finishes and merges green', () => {
    // ENG-FR-08-E2E-TST-01
    it('ENG-FR-08-E2E-TST-01: park for the roadmap, walk to Final, complete; ROADMAP.md commits through pre-commit and CI passes Commit rooms', () => {
        const host = hostRepo(BRANCH);
        put(host, '.pipeline/registry.json', readFileSync(new URL('../../../milestones/06-pipeline-rules/registry.json', import.meta.url), 'utf8'));
        walkToFinal(host);
        assert.match(readFileSync(join(host, 'ROADMAP.md'), 'utf8'), /PARK-001 \| Requirements → roadmap \| reader polls/, 'the engine wrote the leftover at Final');
        assert.match(pipeline(host, 'status').stdout, /Due for this room's documentation pass: \.pipeline\/evidence\/analysis--news-feed\/documentation-maintenance\/reconciliation\.md \(DM-06\)/);

        put(host, `.pipeline/evidence/${SLUG}/documentation-maintenance/reconciliation.md`, ['| Claim | Evidence |', '|-------|----------|',
            '| NEWS-BR-01 | not built — standing warning: an analysis run writes no code |', '| NEWS-FR-01 | not built — standing warning: an analysis run writes no code |', ''].join('\n'));
        judge(host, 'DM-06');
        advance(host, /Run complete/);

        assert.equal(pipeline(host, 'githooks', 'install').status, 0);
        git(host, 'add', '-A');
        const committed = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'Committed the run and its roadmap leftovers'], { cwd: host, encoding: 'utf8' });
        assert.equal(committed.status, 0, `pre-commit accepts the engine's ROADMAP.md after the run completed\n${committed.stdout}${committed.stderr}`);
        assert.match(spawnSync('git', ['show', '--name-only', '--format=', 'HEAD'], { cwd: host, encoding: 'utf8' }).stdout, /^ROADMAP\.md$/m);

        const check = pipeline(host, 'check');
        assert.equal(check.status, 0, check.stdout + check.stderr);
        assert.match(check.stdout, /analysis\/news-feed — complete/);
        const ci = pipeline(host, 'ci');
        assert.equal(ci.status, 0, ci.stdout + ci.stderr);
        assert.match(ci.stdout, /GatePassed\s+Commit rooms: \d+ commit\(s\), each inside its room/);

        // B8-E2E-TST-01 — merged into main, the run is re-checked from a later branch against its own commits.
        const requirements = spawnSync('git', ['ls-files', '*REQUIREMENTS.md'], { cwd: host, encoding: 'utf8' }).stdout.trim();
        const mainBefore = spawnSync('git', ['rev-parse', 'main'], { cwd: host, encoding: 'utf8' }).stdout.trim();
        // A squash merge is not covered: it folds REQUIREMENTS.md's history into one commit, so RC-09's rounds cannot be re-read.
        for (const merge of ['merge commit', 'rebase']) {
            git(host, 'checkout', '-q', 'main');
            git(host, 'reset', '-q', '--hard', mainBefore);
            if (merge === 'rebase') {
                git(host, 'merge', '-q', '--ff-only', BRANCH);
            } else {
                git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'merge', '-q', '--no-ff', '--no-verify', '-m', 'Merged analysis/news-feed', BRANCH);
            }
            git(host, 'checkout', '-q', '-B', 'infra/next');
            const later = pipeline(host, 'check');
            assert.equal(later.status, 0, `${merge}: the merged run stays green on a later branch that did not touch it\n${later.stdout}${later.stderr}`);
            assert.doesNotMatch(later.stdout, /changed on this branch/);
        }
        // B9-E2E-TST-01 — the next feature's own documents, of the same names, leave the merged run green.
        put(host, 'docs/accounts/REQUIREMENTS.md', '# Accounts — Requirements\n');
        put(host, 'docs/accounts/system-design.md', '# Accounts — System Design\n');
        const uncommitted = pipeline(host, 'check');
        assert.equal(uncommitted.status, 0, `another feature's documents, not committed yet\n${uncommitted.stdout}${uncommitted.stderr}`);
        git(host, 'add', 'docs/accounts');
        git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--no-verify', '-m', 'The accounts documents');
        const committedDocs = pipeline(host, 'check');
        assert.equal(committedDocs.status, 0, `another feature's documents, committed\n${committedDocs.stdout}${committedDocs.stderr}`);
        const text = readFileSync(join(host, requirements), 'utf8');
        writeFileSync(join(host, requirements), text.replace(/^- \*\*Acceptance:\*\*.*\n/m, ''));
        const broken = pipeline(host, 'check');
        assert.notEqual(broken.status, 0, 'a later change that breaks the merged run is still caught (SKL-FR-01)');
        assert.match(broken.stdout, /RC-04 .*GateFailed/);
    });
});
