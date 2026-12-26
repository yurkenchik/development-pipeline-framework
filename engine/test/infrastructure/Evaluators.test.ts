import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
        const sd02 = new AttestationFileEvaluator('SD-02', 'system-design', 'design-authorship.md', 'system-design.md');
        write('docs/news-feed/system-design.md', '# D', 60);
        assert.match(sd02.evaluate(context).detail, /missing/);

        write('.pipeline/attestations/feature--news-feed/system-design/design-authorship.md', 'mine', 30);
        assert.equal(sd02.evaluate(context).verdict, 'GatePassed');

        write('docs/news-feed/system-design.md', '# D edited', 0);
        const stale = sd02.evaluate(context);
        assert.equal(stale.verdict, 'GateFailed');
        assert.match(stale.detail, /stale/);
    });

    // ENG-FR-12-UNIT-TST-05 (attestation, committed files)
    it('ENG-FR-12-UNIT-TST-05: for committed files freshness is history order, not file times — a checkout that rewrites the times changes nothing', () => {
        const sd02 = new AttestationFileEvaluator('SD-02', 'system-design', 'design-authorship.md', 'system-design.md');
        const gitIn = (...args: Array<string>): void => {
            execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, stdio: 'ignore' });
        };
        gitIn('init', '-q', '-b', 'main');
        gitIn('commit', '-q', '--allow-empty', '-m', 'Initial commit');
        gitIn('checkout', '-q', '-b', 'feature/news-feed');
        write('docs/news-feed/system-design.md', '# D', 120);
        gitIn('add', '-A');
        gitIn('commit', '-q', '-m', 'Design');
        write('.pipeline/attestations/feature--news-feed/system-design/design-authorship.md', 'mine', 60);
        gitIn('add', '-A');
        gitIn('commit', '-q', '-m', 'Attested');
        // A checkout writes the attested doc last, so it looks newer on disk.
        write('docs/news-feed/system-design.md', '# D', 0);
        write('.pipeline/attestations/feature--news-feed/system-design/design-authorship.md', 'mine', 5);
        assert.equal(sd02.evaluate(context).verdict, 'GatePassed', 'committed after the doc → fresh, whatever the file times say');

        write('docs/news-feed/system-design.md', '# D edited', 0);
        assert.match(sd02.evaluate(context).detail, /stale/, 'an uncommitted doc edit makes a committed attestation stale');
        gitIn('commit', '-q', '-am', 'Edited the design');
        write('docs/news-feed/system-design.md', '# D edited', 900);
        write('.pipeline/attestations/feature--news-feed/system-design/design-authorship.md', 'mine', 0);
        assert.match(sd02.evaluate(context).detail, /stale/, 'a doc commit after the attestation commit is stale, even when the doc looks older on disk');

        write('.pipeline/attestations/feature--news-feed/system-design/design-authorship.md', 'mine, again', 0);
        assert.equal(sd02.evaluate(context).verdict, 'GatePassed', 're-attested after the doc commit, not committed yet → fresh');
        gitIn('commit', '-q', '-am', 'Re-attested');
        assert.equal(sd02.evaluate(context).verdict, 'GatePassed');
    });

    // B9-UNIT-TST-01
    it('B9-UNIT-TST-01: another run\'s document of the same name never makes a finished run\'s attestation stale; its own late edit still does', () => {
        const gitIn = (...args: Array<string>): string =>
            execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        const commitAll = (message: string): string => {
            gitIn('add', '-A');
            gitIn('commit', '-q', '-m', message);
            return gitIn('rev-parse', 'HEAD');
        };
        const cases: Array<[string, string, string, string]> = [
            ['RC-XX', 'requirements-compliance', 'shared-understanding.md', 'REQUIREMENTS.md'],
            ['SD-02', 'system-design', 'design-authorship.md', 'system-design.md'],
            ['AR-21', 'architecture', 'architecture-approval.md', 'ARCHITECTURE.md'],
        ];
        gitIn('init', '-q', '-b', 'main');
        const start = (() => { gitIn('commit', '-q', '--allow-empty', '-m', 'Initial commit'); return gitIn('rev-parse', 'HEAD'); })();
        cases.forEach(([, , , doc]) => write(`docs/news-feed/${doc}`, '# News'));
        commitAll('Documents');
        cases.forEach(([, stage, file]) => write(`.pipeline/attestations/feature--news-feed/${stage}/${file}`, 'mine'));
        const attested = commitAll('Attested');
        const finished: EvaluationContext = { ...context, base: `${start}..${attested}` };
        const verdicts = (of: EvaluationContext): Array<string> => cases.map(([id, stage, file, doc]) => new AttestationFileEvaluator(id, stage, file, doc).evaluate(of).verdict);
        assert.deepEqual(verdicts(finished), ['GatePassed', 'GatePassed', 'GatePassed']);

        gitIn('checkout', '-q', '-b', 'feature/accounts');
        cases.forEach(([, , , doc]) => write(`docs/accounts/${doc}`, '# Accounts'));
        assert.deepEqual(verdicts(finished), ['GatePassed', 'GatePassed', 'GatePassed'], 'uncommitted documents of another run');
        commitAll('The next feature\'s documents');
        assert.deepEqual(verdicts(finished), ['GatePassed', 'GatePassed', 'GatePassed'], 'committed documents of another run');

        cases.forEach(([, , , doc]) => write(`docs/news-feed/${doc}`, '# News, edited by the accounts run'));
        const edited = commitAll('Edited the finished run\'s documents');
        assert.deepEqual(verdicts(finished), ['GatePassed', 'GatePassed', 'GatePassed'], 'a later run approves its own edit; the finished run is compared as it was at its end');
        assert.deepEqual(verdicts({ ...context, base: `${start}..${edited}` }), ['GateFailed', 'GateFailed', 'GateFailed'], 'an edit inside the run\'s own range is stale');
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

        // B9-UNIT-TST-02 — another feature's draft does not fail a finished run; breaking the run's own doc later does.
        const gitIn = (...args: Array<string>): string =>
            execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        gitIn('init', '-q', '-b', 'main');
        gitIn('commit', '-q', '--allow-empty', '-m', 'Initial commit');
        const start = gitIn('rev-parse', 'HEAD');
        gitIn('add', '-A');
        gitIn('commit', '-q', '-m', 'Architecture');
        const finished: EvaluationContext = { ...context, base: `${start}..${gitIn('rev-parse', 'HEAD')}` };
        write('docs/accounts/ARCHITECTURE.md', '# Accounts, just started');
        assert.equal(ar20.evaluate(finished).verdict, 'GatePassed');
        write('docs/news-feed/ARCHITECTURE.md', filled(''));
        assert.equal(ar20.evaluate(finished).verdict, 'GateFailed');
    });
});
