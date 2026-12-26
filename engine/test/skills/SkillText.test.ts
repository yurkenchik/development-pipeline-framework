import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMANDS } from '../../src/cli/Commands.ts';

const FRAMEWORK = fileURLToPath(new URL('../../../', import.meta.url));
// SKL-FR-07 — every skill folder in skills/, so a new skill can't skip these checks.
const SKILLS = readdirSync(join(FRAMEWORK, 'skills')).filter((name) => existsSync(join(FRAMEWORK, 'skills', name, 'SKILL.md'))).sort();
// The skill a human installs by hand; `pipeline setup` copies every other one into the host.
const HAND_INSTALLED = ['cl-pipeline-init'];

function source(path: string): string {
    return readFileSync(join(FRAMEWORK, 'engine', 'src', path), 'utf8');
}

function listed(text: string, constant: string): Array<string> {
    const body = new RegExp(`const ${constant}[^=]*=[^\\[]*\\[([^\\]]*)\\]`).exec(text)?.[1] ?? '';
    return [...body.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '');
}

function files(skill: string): Array<string> {
    const walk = (dir: string): Array<string> => readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : name.endsWith('.md') ? [path] : [];
    });
    return walk(join(FRAMEWORK, 'skills', skill));
}

// Code spans and fenced blocks: where a skill names a command to run.
function code(text: string): Array<string> {
    const fenced = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((match) => match[1] ?? '');
    const spans = [...text.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`\n]+)`/g)].map((match) => match[1] ?? '');
    return [...fenced, ...spans];
}

describe('SKL — the skills say only what the engine does', () => {
    // SKL-BR-03-UNIT-TST-01
    it('SKL-BR-03-UNIT-TST-01: every `pipeline <command>` a skill names is a real engine command, with a real sub-word', () => {
        const wrong: Array<string> = [];
        for (const file of SKILLS.flatMap(files)) {
            for (const snippet of code(readFileSync(file, 'utf8'))) {
                for (const match of snippet.matchAll(/(?:^|[\s/(])pipeline\s+([a-z][a-z-]*)(?:\s+([a-z][a-z-]*))?/g)) {
                    const [, command = '', sub] = match;
                    const subs = COMMANDS[command];
                    if (subs === undefined || (subs !== null && sub !== undefined && !subs.includes(sub)) || (command === 'slice' && sub !== 'start')) {
                        wrong.push(`${relative(FRAMEWORK, file)}: ${match[0].trim()}`);
                    }
                }
            }
        }
        assert.deepEqual(wrong, []);
    });

    // SKL-BR-03-UNIT-TST-02
    it('SKL-BR-03-UNIT-TST-02: the command list matches what the CLI dispatches', () => {
        const source = readFileSync(join(FRAMEWORK, 'engine', 'src', 'cli', 'cli.ts'), 'utf8');
        const dispatch = source.slice(source.indexOf('switch (parsed.command)'), source.indexOf('private ci('));
        const cases = [...dispatch.matchAll(/case '([a-z-]+)':/g)].map((match) => match[1]).filter((name) => name !== undefined && !['pre-commit', 'commit-msg', 'pre-push', 'pre-tool-use', 'post-tool-use'].includes(name));
        assert.deepEqual([...new Set([...cases, 'hook'])].sort(), Object.keys(COMMANDS).sort());
    });

    // SKL-BR-02-UNIT-TST-01
    it('SKL-BR-02-UNIT-TST-01: no link leaves the skill folder; every <framework>/… path exists in the framework', () => {
        const wrong: Array<string> = [];
        for (const skill of SKILLS) {
            const home = join(FRAMEWORK, 'skills', skill);
            for (const file of files(skill)) {
                const text = readFileSync(file, 'utf8');
                for (const [, target = ''] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
                    if (/^(https?:|#|mailto:)/.test(target)) {
                        continue;
                    }
                    const path = resolve(dirname(file), target.split('#')[0] ?? '');
                    if (relative(home, path).startsWith('..') || !existsSync(path)) {
                        wrong.push(`${relative(FRAMEWORK, file)}: link ${target}`);
                    }
                }
                for (const [, path = ''] of text.matchAll(/<framework>\/([^\s`)'"]+)/g)) {
                    if (!/[<…]/.test(path) && !existsSync(join(FRAMEWORK, path.replace(/[.,:;]$/, '')))) {
                        wrong.push(`${relative(FRAMEWORK, file)}: <framework>/${path}`);
                    }
                }
            }
        }
        assert.deepEqual(wrong, []);
    });

    // SKL-FR-03-UNIT-TST-01 / SKL-FR-04-UNIT-TST-01
    it('SKL-FR-03/04-UNIT-TST-01: human-only commands are always handed to the human; no manual mode, no "until the engine exists"', () => {
        const wrong: Array<string> = [];
        for (const file of SKILLS.flatMap(files)) {
            for (const line of readFileSync(file, 'utf8').split('\n')) {
                if (/pipeline (approve|escape|resolve|upgrade)\b/.test(line) && !/human/i.test(line)) {
                    wrong.push(`${relative(FRAMEWORK, file)}: ${line.trim()}`);
                }
                if (/manual mode|mode=manual|until the engine exists/i.test(line)) {
                    wrong.push(`${relative(FRAMEWORK, file)}: ${line.trim()}`);
                }
            }
        }
        assert.deepEqual(wrong, []);
    });

    // SKL-FR-05-UNIT-TST-01
    it('SKL-FR-05-UNIT-TST-01: cl-pipeline-check takes its verdict from `pipeline check` and never changes a run', () => {
        const text = readFileSync(join(FRAMEWORK, 'skills', 'cl-pipeline-check', 'SKILL.md'), 'utf8');
        assert.match(text, /Run `pipeline check`/);
        assert.match(text, /NeedsConsideration/);
        const changing = text.split('\n').filter((line) => /pipeline (init|advance|judge|park|drift|slice|test|align|approve|escape|resolve)\b/.test(line) && !/\bnot\b/.test(line));
        assert.deepEqual(changing, []);
    });

    // SKL-FR-06-UNIT-TST-01
    it('SKL-FR-06-UNIT-TST-01: cl-pipeline-init wires through pipeline setup — no wired.json marker, no GitLab job, the GitHub workflow', () => {
        const text = readFileSync(join(FRAMEWORK, 'skills', 'cl-pipeline-init', 'SKILL.md'), 'utf8');
        assert.match(text, /setup <repository> <version\|latest>/);
        assert.match(text, /<framework>\/ci\/github\/pipeline\.yml/);
        assert.match(text, /`pipeline check`/);
        assert.doesNotMatch(text, /wired\.json|gitlab/i);
    });

    // SKL-FR-07-UNIT-TST-01
    it('SKL-FR-07-UNIT-TST-01: all three skills are checked; each SKILL.md names its own folder and has a description', () => {
        assert.deepEqual(SKILLS, ['cl-pipeline', 'cl-pipeline-check', 'cl-pipeline-init']);
        for (const skill of SKILLS) {
            const head = /^---\n([\s\S]*?)\n---/.exec(readFileSync(join(FRAMEWORK, 'skills', skill, 'SKILL.md'), 'utf8'))?.[1] ?? '';
            assert.match(head, new RegExp(`^name: ${skill}$`, 'm'), skill);
            assert.match(head, /^description: \S/m, skill);
        }
    });

    // SKL-FR-07-UNIT-TST-02
    it('SKL-FR-07-UNIT-TST-02: every --flag next to a `pipeline` command is one the engine or the shim reads', () => {
        const cli = source('cli/cli.ts') + source('cli/ArgumentParser.ts');
        const known = new Set([
            ...listed(cli, 'BOOLEAN_FLAGS'),
            ...[...cli.matchAll(/options\.get\('([a-z-]+)'\)|required\(parsed, '([a-z-]+)'\)/g)].map((match) => match[1] ?? match[2] ?? ''),
            'root', 'framework-root',
        ]);
        const wrong: Array<string> = [];
        for (const file of SKILLS.flatMap(files)) {
            for (const snippet of code(readFileSync(file, 'utf8'))) {
                if (!/(?:^|[\s/(])pipeline(\s|$)/.test(snippet)) {
                    continue;
                }
                for (const [, flag = ''] of snippet.matchAll(/(?:^|\s)--([a-z][a-z-]*)/g)) {
                    if (!known.has(flag) && !/git |node --|ls-remote|clone/.test(snippet)) {
                        wrong.push(`${relative(FRAMEWORK, file)}: --${flag} in ${snippet.trim()}`);
                    }
                }
            }
        }
        assert.deepEqual(wrong, []);
    });

    // SKL-FR-07-UNIT-TST-03
    it('SKL-FR-07-UNIT-TST-03: setup copies, and CI treats as wiring, exactly the skills not installed by hand', () => {
        const copied = SKILLS.filter((skill) => !HAND_INSTALLED.includes(skill));
        assert.deepEqual(listed(source('infrastructure/FileHostWiring.ts'), 'SKILLS').sort(), copied);
        const folders = listed(source('application/CheckUpgradeBranch.ts'), 'WIRING_FOLDERS').filter((folder) => folder.startsWith('.claude/skills/'));
        assert.deepEqual(folders.map((folder) => folder.replace('.claude/skills/', '').replace(/\/$/, '')).sort(), copied);
    });
});
