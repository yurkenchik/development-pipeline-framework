import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLI, hostRepo, openRun, pipeline, pipelineWithInput } from '../support/hostRepo.ts';

function preToolUse(host: string, toolName: string, toolInput: Record<string, unknown>): ReturnType<typeof pipelineWithInput> {
    const input = JSON.stringify({ session_id: 's', cwd: host, hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput, tool_use_id: 't' });
    return pipelineWithInput(host, input, 'hook', 'pre-tool-use', '--root', host);
}

describe('HK-BR-01 / HK-BR-04 — the write guard through the real command line', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
    });

    // HK-BR-01-E2E-TST-01 (file tools)
    it('HK-BR-01-E2E-TST-01: in Requirements, a requirements fragment is written and production code is refused before it happens', () => {
        const beforeInit = preToolUse(host, 'Write', { file_path: join(host, 'docs/news-feed/REQUIREMENTS.md'), content: '# R' });
        assert.equal(beforeInit.status, 2);
        assert.match(beforeInit.stderr, /pipeline init/);

        openRun(host);
        assert.equal(preToolUse(host, 'Write', { file_path: join(host, 'docs/news-feed/REQUIREMENTS.md'), content: '# R' }).status, 0);
        const code = preToolUse(host, 'Edit', { file_path: 'src/main/java/Feed.java', old_string: 'a', new_string: 'b' });
        assert.equal(code.status, 2);
        assert.match(code.stderr, /src\/main\/java\/Feed\.java.*refused in Requirements/);
        const state = preToolUse(host, 'Write', { file_path: join(host, '.pipeline/state/feature--news-feed.json'), content: '{}' });
        assert.equal(state.status, 2);
        assert.match(state.stderr, /engine or the human only/);
    });

    // HK-BR-04-UNIT-TST-01 (through the CLI)
    it('HK-BR-04-UNIT-TST-01: a broken profile refuses the write instead of letting it through', () => {
        openRun(host);
        const target = { file_path: join(host, 'docs/news-feed/REQUIREMENTS.md'), content: '' };
        assert.equal(preToolUse(host, 'Write', target).status, 0, 'allowed while the profile is fine');
        writeFileSync(join(host, 'pipeline.profile'), '## 1. Host inputs\n');
        const broken = preToolUse(host, 'Write', target);
        assert.equal(broken.status, 2);
        assert.match(broken.stderr, /couldn't answer.*profile/);
        const missingRoot = pipelineWithInput(host, '{"tool_name":"Write"', 'hook', 'pre-tool-use', '--root', host);
        assert.equal(missingRoot.status, 2);
        assert.match(missingRoot.stderr, /couldn't read the hook input/);
    });
});

function bash(host: string, event: 'pre-tool-use' | 'post-tool-use', command: string, id = 'toolu_e2e'): ReturnType<typeof pipelineWithInput> {
    const hookEvent = event === 'pre-tool-use' ? 'PreToolUse' : 'PostToolUse';
    const input = JSON.stringify({ session_id: 's', cwd: host, hook_event_name: hookEvent, tool_name: 'Bash', tool_input: { command }, tool_use_id: id });
    return pipelineWithInput(host, input, 'hook', event, '--root', host);
}

describe('HK-BR-01 / HK-BR-02 — the Bash guard through the real command line', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
        openRun(host);
    });

    // HK-BR-02-E2E-TST-01
    it('HK-BR-02-E2E-TST-01: the agent can’t run escape or resolve, however it spells them', () => {
        for (const command of ['pipeline escape --to requirements --reason gap', `node ${CLI} resolve RS-04 --as passed --reason ok`, 'sh -c "pipeline escape --to requirements --reason x"']) {
            const refused = bash(host, 'pre-tool-use', command);
            assert.equal(refused.status, 2, command);
            assert.match(refused.stderr, /human/);
        }
        assert.equal(bash(host, 'pre-tool-use', 'pipeline status').status, 0);
    });

    // HK-FR-05-E2E-TST-01
    it('HK-FR-05-E2E-TST-01: a Bash write outside the room is caught after it runs, recorded, and blocks advance until the human resolves it', () => {
        assert.equal(bash(host, 'pre-tool-use', 'mkdir -p src/main && echo x > src/main/A.java').status, 0);
        mkdirSync(join(host, 'src', 'main'), { recursive: true });
        writeFileSync(join(host, 'src', 'main', 'A.java'), 'x');
        const caught = bash(host, 'post-tool-use', 'mkdir -p src/main && echo x > src/main/A.java');
        assert.equal(caught.status, 2);
        assert.match(caught.stderr, /VIO-001 src\/main\/A\.java/);
        assert.match(caught.stderr, /resolve VIO-001/);

        assert.match(pipeline(host, 'status').stdout, /Violations: VIO-001 src\/main\/A\.java/);
        const advance = pipeline(host, 'advance');
        assert.equal(advance.status, 1);
        assert.match(advance.stdout, /VIO-001/);

        const resolved = pipeline(host, 'resolve', 'VIO-001', '--as', 'passed', '--reason', 'file removed');
        assert.equal(resolved.status, 0, resolved.stderr);
        assert.match(pipeline(host, 'status').stdout, /Violations: none/);
    });
});

function contextHook(host: string, event: 'session-start' | 'user-prompt-submit'): string {
    const result = pipelineWithInput(host, JSON.stringify({ session_id: 's', cwd: host, prompt: 'hi' }), 'hook', event, '--root', host);
    assert.equal(result.status, 0, result.stderr);
    return (JSON.parse(result.stdout) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext;
}

describe('HK-BR-03 — the agent always knows the room', () => {
    // HK-BR-03-E2E-TST-01
    it('HK-BR-03-E2E-TST-01: session start and every prompt carry the room and the brief; drift flags are logged and counted', () => {
        const host = hostRepo('feature/news-feed');
        assert.match(contextHook(host, 'session-start'), /pipeline init/);
        openRun(host);
        const start = contextHook(host, 'session-start');
        assert.match(start, /Room: Requirements/);
        assert.match(start, /Purpose of this room: Settle \*what\*/);
        const prompt = contextHook(host, 'user-prompt-submit');
        assert.match(prompt, /^Pipeline room: Requirements/);
        assert.match(prompt, /\| Belongs here \|/);

        const flagged = pipeline(host, 'drift', 'chose Redis for the feed', '--belongs', 'design');
        assert.equal(flagged.status, 0, flagged.stderr);
        assert.match(flagged.stdout, /Drift flag 1 logged: chose Redis for the feed → Design/);
        assert.match(pipeline(host, 'status').stdout, /Drift flags: 1/);
        assert.match(contextHook(host, 'user-prompt-submit'), /Drift flags: 1/);
    });
});

describe('HK-FR-09 / HK-FR-10 — pipeline hooks install, and RunStart refusing a host without them', () => {
    // HK-FR-10-E2E-TST-01
    it('HK-FR-10-E2E-TST-01: --check fails until install; RunStart reports RS-06 until the hooks are in', () => {
        const host = hostRepo('feature/news-feed');
        const before = pipeline(host, 'hooks', 'install', '--check');
        assert.equal(before.status, 1);
        assert.match(before.stdout, /PreToolUse .*missing/);
        assert.equal(pipeline(host, 'init').status, 1);
        assert.match(pipeline(host, 'gate').stdout, /RS-06.*GateFailed/);

        const installed = pipeline(host, 'hooks', 'install');
        assert.equal(installed.status, 0, installed.stderr);
        assert.match(installed.stdout, /\.claude\/settings\.json/);
        assert.match(pipeline(host, 'hooks', 'install').stdout, /already installed/);
        assert.equal(pipeline(host, 'hooks', 'install', '--check').status, 0);
        assert.doesNotMatch(pipeline(host, 'gate').stdout, /RS-06.*GateFailed/);
    });
});
