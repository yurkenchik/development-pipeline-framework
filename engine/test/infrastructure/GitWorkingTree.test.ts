import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GitWorkingTree } from '../../src/infrastructure/GitWorkingTree.ts';
import { FileSnapshotStore } from '../../src/infrastructure/FileSnapshotStore.ts';

function git(cwd: string, ...args: Array<string>): void {
    assert.equal(spawnSync('git', args, { cwd }).status, 0);
}

describe('HK-FR-05 — the working tree as git and the .pipeline folder see it', () => {
    // HK-FR-05-UNIT-TST-01 (real tree)
    it('HK-FR-05-UNIT-TST-01: modified, new, deleted and ignored .pipeline files all show up as changes', () => {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-tree-'));
        git(root, 'init', '-q', '-b', 'main');
        writeFileSync(join(root, '.gitignore'), '.pipeline/runs/\n');
        writeFileSync(join(root, 'kept.md'), 'a');
        writeFileSync(join(root, 'gone.md'), 'a');
        git(root, 'add', '.');
        git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'init');
        const tree = new GitWorkingTree(root);
        const before = tree.snapshot();
        assert.deepEqual(before, {}, 'a clean tree has nothing to compare');

        writeFileSync(join(root, 'kept.md'), 'b');
        rmSync(join(root, 'gone.md'));
        mkdirSync(join(root, 'src', 'main'), { recursive: true });
        writeFileSync(join(root, 'src', 'main', 'A.java'), 'class A {}');
        mkdirSync(join(root, '.pipeline', 'runs'), { recursive: true });
        writeFileSync(join(root, '.pipeline', 'runs', 'r.txt'), 'report');
        const after = tree.snapshot();
        assert.deepEqual(Object.keys(after).sort(), ['.pipeline/runs/r.txt', 'gone.md', 'kept.md', 'src/main/A.java']);
        assert.equal(after['gone.md'], 'missing');

        const changedAgain = tree.snapshot();
        writeFileSync(join(root, 'kept.md'), 'c');
        assert.notEqual(tree.snapshot()['kept.md'], changedAgain['kept.md'], 'a second edit of an already-modified file is a change');

        const store = new FileSnapshotStore(root);
        store.save('toolu_1', after);
        assert.deepEqual(store.take('toolu_1'), after);
        assert.equal(store.take('toolu_1'), null, 'a snapshot is used once');
        assert.equal(store.take('../../etc'), null, 'an id is never a path');
    });

    // HK-FR-05-INT-TST-01
    it('HK-FR-05-INT-TST-01: matchesHead — a file equal to HEAD\'s content (or absent in both) matches; an edit, a new file or a deletion does not', () => {
        const root = mkdtempSync(join(tmpdir(), 'pipeline-tree-'));
        git(root, 'init', '-q', '-b', 'main');
        writeFileSync(join(root, 'kept.md'), 'a');
        writeFileSync(join(root, 'gone.md'), 'a');
        git(root, 'add', '.');
        git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'init');
        const tree = new GitWorkingTree(root);
        assert.equal(tree.matchesHead('kept.md'), true);
        assert.equal(tree.matchesHead('never.md'), true, 'absent at HEAD and on disk');
        writeFileSync(join(root, 'kept.md'), 'b');
        rmSync(join(root, 'gone.md'));
        writeFileSync(join(root, 'new.md'), 'n');
        assert.equal(tree.matchesHead('kept.md'), false);
        assert.equal(tree.matchesHead('gone.md'), false);
        assert.equal(tree.matchesHead('new.md'), false);
    });
});
