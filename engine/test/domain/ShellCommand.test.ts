import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ShellCommand } from '../../src/domain/ShellCommand.ts';

describe('HK-FR-04 — reading a Bash command for engine calls', () => {
    // HK-FR-04-UNIT-TST-01
    it('HK-FR-04-UNIT-TST-01: escape and resolve are found whatever the spelling', () => {
        const spellings: Array<[string, string]> = [
            ['pipeline escape --to requirements --reason "gap"', 'escape'],
            ['node /fw/engine/src/cli/cli.ts resolve RS-04 --as passed --reason ok', 'resolve'],
            ['cd /host && pipeline escape --to design --reason x', 'escape'],
            ['FOO=1 pipeline resolve VIO-001 --as passed --reason r', 'resolve'],
            ['env -i PATH=/bin pipeline escape --to design --reason r', 'escape'],
            ['sh -c "pipeline escape --to design --reason r"', 'escape'],
            ["bash -lc 'node ../engine/src/cli/cli.ts resolve X --as passed --reason r'", 'resolve'],
            ['echo $(pipeline escape --to design --reason r)', 'escape'],
            ['npx pipeline resolve X --as tradeoff --reason r', 'resolve'],
            ['/usr/local/bin/pipeline --json escape --to design --reason r', 'escape'],
            ['pipeline --root /host resolve X --as passed --reason r', 'resolve'],
            ['pipeline status\npipeline escape --to design --reason r', 'escape'],
        ];
        for (const [command, expected] of spellings) {
            assert.equal(new ShellCommand(command).humanOnlyCall(), expected, command);
        }
    });

    // HK-FR-04-UNIT-TST-02
    it('HK-FR-04-UNIT-TST-02: the agent’s own engine commands, and words that merely look alike, pass', () => {
        for (const command of [
            'pipeline status', 'pipeline advance --json', 'pipeline park "an escape hatch for editors" --for architecture',
            'pipeline judge RC-05 --concern "how do we resolve conflicts?"', 'pipeline gate', 'pipeline slice start NEWS-FR-01',
            'pipeline test', 'pipeline align', 'pipeline can-write src/main/A.java', 'pipeline drift "aggregates" --belongs design',
            'grep -rn escape src/', 'cat pipeline.profile', 'git log --grep resolve', 'npm run escape',
        ]) {
            assert.equal(new ShellCommand(command).humanOnlyCall(), null, command);
        }
    });

    // HK-FR-05-UNIT-TST-02 (which commands may change engine-owned files)
    it('HK-FR-05-UNIT-TST-02: a command is engine-only when every part of it is an agent-allowed engine call', () => {
        for (const command of ['pipeline advance', 'cd /host && pipeline test', 'node /fw/engine/src/cli/cli.ts park "x" --for design', 'pipeline status | head -5']) {
            assert.equal(new ShellCommand(command).isEngineOnly(), true, command);
        }
        for (const command of [
            'pipeline advance && rm -rf .pipeline/state', 'pipeline status > .pipeline/state/x.json', 'echo hi',
            'pipeline escape --to design --reason r', 'pipeline test; sed -i s/a/b/ src/main/A.java', 'pipeline $(echo advance)', '',
        ]) {
            assert.equal(new ShellCommand(command).isEngineOnly(), false, command);
        }
    });
});
