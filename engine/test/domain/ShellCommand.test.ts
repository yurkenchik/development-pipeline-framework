import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ShellCommand } from '../../src/domain/ShellCommand.ts';

describe('HK-FR-04 — reading a Bash command for engine calls', () => {
    // HK-FR-04-UNIT-TST-01
    it('HK-FR-04-UNIT-TST-01: escape, resolve and approve are found whatever the spelling', () => {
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
            ['pipeline approve', 'approve'],
            ['pipeline status && .pipeline/bin/pipeline approve --note "ok"', 'approve'],
            ['sh -c "pipeline approve"', 'approve'],
            ['echo y | script -q /dev/null pipeline approve', 'approve'],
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
            'pipeline park "approve twice?" --for design',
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

    // HK-FR-05-UNIT-TST-06
    it('HK-FR-05-UNIT-TST-06: 2>&1, /dev/null, read-only filters and operators inside quotes keep an engine call engine-only; a file redirect still does not', () => {
        for (const command of [
            'pipeline advance 2>&1 | tail -20', 'pipeline gate 2>/dev/null | cut -c1-120', 'pipeline status --json | jq .room | cat',
            'pipeline park "cache feed; then warm it | maybe & later" --for design', "pipeline drift 'a > b' --belongs architecture",
            'pipeline judge RC-05 --concern "uses 2>&1 && retries" 2>&1', 'pipeline test >/dev/null 2>&1',
        ]) {
            assert.equal(new ShellCommand(command).whyNotEngineOnly(), null, command);
        }
        const why: Array<[string, RegExp]> = [
            ['pipeline status > out.txt', /redirects into or out of a file/],
            ['pipeline status 2> err.txt', /redirects into or out of a file/],
            ['pipeline gate | tee report.txt', /'tee' is neither an engine call nor a read-only filter/],
            ['pipeline park "x --for design', /unclosed quote/],
            ['pipeline status && echo "$(rm -rf src)"', /command substitution/],
            ['echo hi | cat', /no engine call/],
        ];
        for (const [command, expected] of why) {
            assert.match(new ShellCommand(command).whyNotEngineOnly() ?? '', expected, command);
        }
    });

    // HK-FR-04-UNIT-TST-03
    it('HK-FR-04-UNIT-TST-03: a human-only word inside a heredoc body is text being written, not a call; outside it, still refused', () => {
        const writing = ['cat > notes.md <<\'EOF\'', 'Then the human runs: pipeline resolve VIO-001 --as passed --reason r', 'EOF'].join('\n');
        assert.equal(new ShellCommand(writing).humanOnlyCall(), null);
        const indented = ['cat <<-END > notes.md', '\tpipeline escape --to design --reason r', '\tEND', 'pipeline status'].join('\n');
        assert.equal(new ShellCommand(indented).humanOnlyCall(), null);
        const after = ['cat > notes.md <<EOF', 'text', 'EOF', 'pipeline resolve VIO-001 --as passed --reason r'].join('\n');
        assert.equal(new ShellCommand(after).humanOnlyCall(), 'resolve', 'a call after the heredoc ends is a call');
        assert.equal(new ShellCommand('bash <<EOF\npipeline escape --to design --reason r\nEOF').humanOnlyCall(), 'escape', 'a heredoc fed to a shell is commands');
        assert.equal(new ShellCommand("ssh host sh -s <<'X'\npipeline resolve A --as passed --reason r\nX").humanOnlyCall(), 'resolve');
    });
});
