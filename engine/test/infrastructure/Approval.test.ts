import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { EvaluationContext } from '../../src/domain/EvaluationContext.ts';
import { FileApprovalStore } from '../../src/infrastructure/FileApprovalStore.ts';
import { GitRoomDocuments } from '../../src/infrastructure/GitRoomDocuments.ts';
import { ApprovalEvaluator } from '../../src/infrastructure/evaluators/ApprovalEvaluator.ts';
import { OneWayDecisions } from '../../src/infrastructure/evaluators/docs/OneWayDecisions.ts';

const CASES: ReadonlyArray<[string, string, string, string]> = [
    ['SD-02', 'system-design', 'system-design.md', 'design-authorship.md'],
    ['AR-21', 'architecture', 'ARCHITECTURE.md', 'architecture-approval.md'],
];

describe('ENG-FR-20 — SD-02 and AR-21 read the approval', () => {
    let root: string;
    let start: string;
    let context: EvaluationContext;

    const git = (...args: Array<string>): string =>
        execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const write = (path: string, content: string): void => {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), content);
    };
    const commit = (): string => {
        git('add', '-A');
        git('commit', '-q', '--allow-empty', '-m', 'Work');
        return git('rev-parse', 'HEAD');
    };
    const approve = (constraintId: string, stage: string, document: string): void => {
        const documents = new GitRoomDocuments(root, 'docs', 'main');
        new FileApprovalStore(root).record('feature--news-feed', stage, {
            constraintId, documents: documents.ofRun(document).map((path) => ({ path, blob: documents.committedBlob(path) as string })), decisions: [], note: null, at: 't',
        });
    };

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'pipeline-approval-'));
        git('init', '-q', '-b', 'main');
        write('docs/old/system-design.md', '# Old\n');
        write('docs/old/ARCHITECTURE.md', '# Old\n');
        start = commit();
        git('checkout', '-q', '-b', 'feature/news-feed');
        context = { hostRoot: root, branchSlug: 'feature--news-feed', run: {} as never, docsHome: 'docs/', full: false, profile: null };
    });

    for (const [id, stage, document, file] of CASES) {
        const path = `docs/news-feed/${document}`;
        const evaluate = (of: EvaluationContext = context): { verdict: string; detail: string } => new ApprovalEvaluator(id, stage, document, file).evaluate(of);

        // ENG-FR-20-UNIT-TST-04
        it(`ENG-FR-20-UNIT-TST-04: ${id} waits for the approval, lapses on an edit, and holds again when the approved content is back`, () => {
            write(path, '# One\n');
            commit();
            assert.match(evaluate().detail, /waiting for approval: the human runs `pipeline approve`/);
            approve(id, stage, document);
            assert.equal(evaluate().verdict, 'GatePassed');
            write(path, '# Two\n');
            assert.match(evaluate().detail, new RegExp(`${path} changed since its approval`), 'an uncommitted edit');
            commit();
            assert.equal(evaluate().verdict, 'GateFailed', 'a committed edit');
            write(path, '# One\n');
            assert.equal(evaluate().verdict, 'GatePassed', 'the exact content is back');
            write(`docs/accounts/${document}`, '# Added by this run\n');
            assert.match(evaluate().detail, new RegExp(`docs/accounts/${document} is not in the approval`));
            rmSync(join(root, 'docs/accounts'), { recursive: true });
            rmSync(join(root, path));
            assert.match(evaluate().detail, /is gone since its approval/);
        });

        // ENG-FR-20-UNIT-TST-05
        it(`ENG-FR-20-UNIT-TST-05: ${id} — a finished run ignores what later runs add or edit (B9); a run with only ${file} is checked the old way`, () => {
            write(path, '# One\n');
            commit();
            approve(id, stage, document);
            const finished: EvaluationContext = { ...context, base: `${start}..${commit()}` };
            git('checkout', '-q', '-b', 'feature/accounts');
            write(`docs/accounts/${document}`, '# Accounts\n');
            write(path, '# Edited by the accounts run\n');
            assert.equal(evaluate(finished).verdict, 'GatePassed');
            commit();
            assert.equal(evaluate(finished).verdict, 'GatePassed');

            git('checkout', '-q', 'feature/news-feed');
            rmSync(join(root, '.pipeline'), { recursive: true });
            write(`.pipeline/attestations/feature--news-feed/${stage}/${file}`, 'mine');
            commit();
            assert.equal(evaluate().verdict, 'GatePassed');
            write(path, '# Two\n');
            commit();
            assert.match(evaluate().detail, /stale.*the human runs `pipeline approve`/);
        });
    }

    // ENG-FR-20-INT-TST-01
    it('ENG-FR-20-INT-TST-01: the run\'s documents, their committed blob and the diff come from git; one-way decisions from the document', () => {
        write('docs/news-feed/system-design.md', '# One\n');
        const documents = new GitRoomDocuments(root, 'docs/', 'main');
        assert.deepEqual(documents.ofRun('system-design.md'), ['docs/news-feed/system-design.md'], 'not every file of that name');
        assert.equal(documents.committedBlob('docs/news-feed/system-design.md'), null);
        commit();
        const blob = documents.committedBlob('docs/news-feed/system-design.md') as string;
        write('docs/news-feed/system-design.md', '# Two\n');
        commit();
        assert.match(documents.diffSince(blob, 'docs/news-feed/system-design.md') ?? '', /-# One\n\+# Two/);
        assert.equal(documents.diffSince('0123456789012345678901234567890123456789', 'docs/news-feed/system-design.md'), null);

        const architecture = ['## 5. Architecture decisions', '| ID | Date | Decision | Chosen | Rejected | One-way? |', '|----|------|----------|--------|----------|:--------:|',
            '| `N-DEC-01` | d | one store | a | b | **yes** |', '| N-DEC-02 | d | a cache | a | b | no |', '| `{{FEAT}}-DEC-NN` | d | {{…}} | a | b | {{yes / no}} |'].join('\n');
        assert.deepEqual(new OneWayDecisions().of(architecture), [{ id: 'N-DEC-01', decision: 'one store' }]);
        const design = ['## 7. Patterns', '| Concern | Decision |', '|--|--|', '| x | y |', '## 9. One-way decisions — SD-02 (optional)', '| ID | Decision | Why it is hard to reverse | Provenance |', '|--|--|--|--|',
            '| N-DEC-03 | public ids | links | OWNER-STATED |', '| `{{FEAT}}-DEC-NN` | {{…}} | {{…}} | {{OWNER-STATED}} |'].join('\n');
        assert.deepEqual(new OneWayDecisions().of(design), [{ id: 'N-DEC-03', decision: 'public ids' }]);
    });
});
