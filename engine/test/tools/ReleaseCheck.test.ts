import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { git } from '../support/hostRepo.ts';
import { index, notes } from '../support/releaseLedger.ts';

const TOOL = new URL('../../tools/release-check.ts', import.meta.url).pathname;

function framework(commands: Array<{ name: string; command: string }>): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-release-'));
    mkdirSync(join(root, 'versions'));
    writeFileSync(join(root, 'versions', 'README.md'), index('1.0.0', '1.1.0'));
    writeFileSync(join(root, 'versions', '1.1.0.md'), notes('1.1.0', 'minor'));
    writeFileSync(join(root, 'release.json'), JSON.stringify({ commands }));
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'add', '-A');
    git(root, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'one');
    git(root, 'tag', 'v1.0.0');
    return root;
}

describe('DST-FR-14 — node engine/tools/release-check.ts <version>', () => {
    // DST-FR-14-INT-TST-01
    it('DST-FR-14-INT-TST-01: reads the ledger and the git tags, runs every release.json command, and passes only when all hold', () => {
        const ok = framework([{ name: 'tests', command: 'node -e "process.exit(0)"' }]);
        const passed = spawnSync(process.execPath, [TOOL, '1.1.0', '--root', ok], { encoding: 'utf8' });
        assert.equal(passed.status, 0, passed.stderr);
        assert.match(passed.stdout, /v1\.1\.0 is ready to tag \(minor bump from v1\.0\.0\)/);
        assert.match(passed.stdout, /✔ tests/);

        const red = framework([{ name: 'tests', command: 'node -e "console.log(\'2 failing\'); process.exit(1)"' }, { name: 'tsc', command: 'node -e "process.exit(0)"' }]);
        const failed = spawnSync(process.execPath, [TOOL, '1.1.0', '--root', red], { encoding: 'utf8' });
        assert.equal(failed.status, 1);
        assert.match(failed.stderr, /✖ tests \(exit 1\)\n\s+2 failing/);
        assert.match(failed.stdout, /✔ tsc/, 'every command runs, so one release attempt shows every problem');

        const tagged = spawnSync(process.execPath, [TOOL, '1.0.0', '--root', ok], { encoding: 'utf8' });
        assert.equal(tagged.status, 1);
        assert.match(tagged.stderr, /v1\.0\.0 is already released/);

        const usage = spawnSync(process.execPath, [TOOL], { encoding: 'utf8' });
        assert.equal(usage.status, 2);
    });
});
