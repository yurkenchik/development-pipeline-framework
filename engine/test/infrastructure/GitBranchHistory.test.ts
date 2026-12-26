import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { FileHumanRecords } from '../../src/infrastructure/FileHumanRecords.ts';
import { FilePassedCommits } from '../../src/infrastructure/FilePassedCommits.ts';
import { GitBranchHistory } from '../../src/infrastructure/GitBranchHistory.ts';
import { WorktreeCommitSuite } from '../../src/infrastructure/WorktreeCommitSuite.ts';
import { git, hostRepo } from '../support/hostRepo.ts';

function write(host: string, path: string, content: string): void {
    mkdirSync(dirname(join(host, path)), { recursive: true });
    writeFileSync(join(host, path), content);
}

function commit(host: string, message: string): string {
    git(host, 'add', '-A');
    git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', message);
    return spawnSync('git', ['rev-parse', 'HEAD'], { cwd: host, encoding: 'utf8' }).stdout.trim();
}

describe('CI-FR-05 / CI-FR-07 / CI-FR-10 — reading the branch from git', () => {
    // CI-FR-05-INT-TST-01
    it('CI-FR-05-INT-TST-01: commits oldest first along the first parent, with paths, parent and message; a clean merge of main lists nothing of main\'s', () => {
        const host = hostRepo('feature/news-feed');
        const history = new GitBranchHistory(host);
        const base = history.mergeBase('main');
        write(host, 'docs/a/REQUIREMENTS.md', 'v1');
        const first = commit(host, 'Wrote requirements\n\nDocs-Impact: REQUIREMENTS.md');
        write(host, 'docs/a/REQUIREMENTS.md', 'v2');
        write(host, 'src/main/A.ts', 'a');
        const second = commit(host, 'Second');

        git(host, 'checkout', '-q', 'main');
        write(host, 'MAIN.md', 'from main');
        commit(host, 'On main');
        git(host, 'checkout', '-q', 'feature/news-feed');
        git(host, '-c', 'user.email=t@t', '-c', 'user.name=t', 'merge', '-q', '--no-edit', 'main');

        const newBase = history.mergeBase('main');
        assert.notEqual(newBase, base, 'merging main moves the merge-base');
        const all = history.commits(newBase);
        assert.match(all[0]?.message ?? '', /Created the pipeline profile/, 'the host\'s own profile commit comes first');
        const commits = all.slice(1);
        assert.deepEqual(commits.map((entry) => entry.sha).slice(0, 2), [first, second]);
        assert.deepEqual(commits[0]?.paths, ['docs/a/REQUIREMENTS.md']);
        assert.equal(commits[0]?.parent, all[0]?.sha);
        assert.match(commits[0]?.message ?? '', /Docs-Impact: REQUIREMENTS\.md/);
        assert.deepEqual([...(commits[1]?.paths ?? [])].sort(), ['docs/a/REQUIREMENTS.md', 'src/main/A.ts']);
        assert.equal(commits[2]?.merge, true);
        assert.deepEqual(commits[2]?.paths, [], 'a clean merge changes nothing itself');

        assert.equal(history.isAncestor(base, newBase), true, 'the old branch point sits below the new base');
        assert.equal(history.isAncestor(second, newBase), false);
        assert.equal(history.fileAt(first, 'docs/a/REQUIREMENTS.md'), 'v1');
        assert.equal(history.fileAt(first, 'missing.md'), null);
        assert.deepEqual([...history.changedSince(newBase)].sort(), ['docs/a/REQUIREMENTS.md', 'pipeline.profile', 'src/main/A.ts']);
    });

    // CI-FR-05-INT-TST-02
    it('CI-FR-05-INT-TST-02: in a CI clone the base is found as origin/<base>; no base at all is a configuration error', () => {
        const origin = hostRepo('feature/news-feed');
        write(origin, 'src/main/A.ts', 'a');
        commit(origin, 'A');
        const clone = mkdtempSync(join(tmpdir(), 'pipeline-clone-'));
        git(clone, 'clone', '-q', '--branch', 'feature/news-feed', origin, '.');
        const history = new GitBranchHistory(clone);
        assert.equal(spawnSync('git', ['rev-parse', '--verify', '-q', 'main'], { cwd: clone }).status, 1, 'no local main in a CI clone');
        assert.equal(history.commits(history.mergeBase('main')).length, 2, 'profile commit + A');
        assert.throws(() => history.mergeBase('trunk'), /no base branch 'trunk'/);
    });

    // CI-FR-07-INT-TST-01
    it('CI-FR-07-INT-TST-01: the suite runs in a throwaway worktree of the commit; the host tree is untouched', () => {
        const host = hostRepo('feature/news-feed');
        const without = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: host, encoding: 'utf8' }).stdout.trim();
        write(host, 'marker.txt', 'x');
        const withMarker = commit(host, 'Marker');
        write(host, 'scratch.txt', 'uncommitted');
        const suite = new WorktreeCommitSuite(host);
        const command = 'node -e "process.exit(require(\'fs\').existsSync(\'marker.txt\') ? 0 : 1)"';
        assert.equal(suite.run(withMarker, command).passed, true);
        const red = suite.run(without, command);
        assert.equal(red.passed, false);
        assert.equal(readFileSync(join(host, 'scratch.txt'), 'utf8'), 'uncommitted', 'the host working tree is left alone');
        assert.equal(spawnSync('git', ['worktree', 'list'], { cwd: host, encoding: 'utf8' }).stdout.trim().split('\n').length, 1, 'no worktree left behind');
    });

    // CI-FR-07-UNIT-TST-02
    it('CI-FR-07-UNIT-TST-02: the passed-commits cache survives between runs and is keyed by command', () => {
        const file = join(mkdtempSync(join(tmpdir(), 'pipeline-cache-')), 'nested', 'passed.json');
        new FilePassedCommits(file).add('abc', 'npm test');
        assert.equal(new FilePassedCommits(file).has('abc', 'npm test'), true);
        assert.equal(new FilePassedCommits(file).has('abc', 'npm run test:all'), false);
        assert.equal(existsSync(file), true);
    });

    // CI-FR-10-UNIT-TST-02
    it('CI-FR-10-UNIT-TST-02: every resolution on the branch is read from the attestations folder', () => {
        const host = mkdtempSync(join(tmpdir(), 'pipeline-human-'));
        write(host, '.pipeline/attestations/feature--news-feed/requirements-compliance/resolutions.json',
            JSON.stringify({ 'RC-04': { constraintId: 'RC-04', as: 'passed', reason: 'checked by hand', at: 't' } }));
        write(host, '.pipeline/attestations/feature--news-feed/testing/resolutions.json',
            JSON.stringify({ 'TS-11': { constraintId: 'TS-11', as: 'tradeoff', reason: 'debt owned', at: 't' } }));
        assert.deepEqual(new FileHumanRecords(host).resolutions('feature--news-feed'), [
            'requirements-compliance RC-04 as passed: checked by hand',
            'testing TS-11 as tradeoff: debt owned',
        ]);
        assert.deepEqual(new FileHumanRecords(host).resolutions('feature--other'), []);
    });

    // ENG-FR-20-UNIT-TST-06
    it('ENG-FR-20-UNIT-TST-06: every approval on the branch is listed for the reviewer, with its decisions and note', () => {
        const host = mkdtempSync(join(tmpdir(), 'pipeline-human-'));
        const approval = { documents: [{ path: 'docs/news-feed/system-design.md', blob: 'b' }], decisions: ['NEWS-DEC-02'], note: 'as discussed', at: 't' };
        write(host, '.pipeline/attestations/feature--news-feed/system-design/approval.json', JSON.stringify({ constraintId: 'SD-02', ...approval }));
        write(host, '.pipeline/attestations/feature--news-feed/architecture/approval.json', JSON.stringify({ constraintId: 'AR-21', ...approval, decisions: [], note: null }));
        assert.deepEqual(new FileHumanRecords(host).approvals('feature--news-feed'), [
            'architecture AR-21 approved: docs/news-feed/system-design.md; one-way decisions: none listed',
            'system-design SD-02 approved: docs/news-feed/system-design.md; one-way decisions: NEWS-DEC-02; note: as discussed',
        ]);
        assert.deepEqual(new FileHumanRecords(host).resolutions('feature--news-feed'), []);
    });
});
