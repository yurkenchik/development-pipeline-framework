#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FrameworkVersion } from '../src/domain/FrameworkVersion.ts';
import { ReleaseRules } from '../src/domain/ReleaseRules.ts';

// DST-FR-14 — node engine/tools/release-check.ts <X.Y.Z> [--root <framework>]
// The gate before `git tag v<X.Y.Z>`: the ledger (versions/) is complete and the bump matches what Compatibility declares,
// the version is new and higher, and every command in release.json passes. All of it runs, so one attempt shows every problem.
interface ReleaseCommand {
    readonly name: string;
    readonly command: string;
    readonly cwd?: string;
}

const args = process.argv.slice(2);
const rootAt = args.indexOf('--root');
const root = rootAt >= 0 ? resolve(args[rootAt + 1] ?? '.') : fileURLToPath(new URL('../../', import.meta.url));
const version = args.find((arg, position) => !arg.startsWith('--') && args[position - 1] !== '--root');

if (version === undefined) {
    process.stderr.write('usage-error: node engine/tools/release-check.ts <X.Y.Z> [--root <framework>]\n');
    process.exit(2);
}

const read = (path: string): string | null => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null);
const tags = spawnSync('git', ['tag', '--list', 'v*'], { cwd: root, encoding: 'utf8' });
const released = tags.status === 0 ? tags.stdout.split('\n').filter((tag) => tag.length > 0) : [];
const parsed = FrameworkVersion.parse(version);
const problems = ReleaseRules.problems({ version, notes: parsed === null ? null : read(`versions/${parsed.toString()}.md`), index: read('versions/README.md') ?? '', released });

const config = read('release.json');
const commands: Array<ReleaseCommand> = config === null ? [] : (JSON.parse(config) as { commands: Array<ReleaseCommand> }).commands;
if (config === null) {
    problems.push('release.json is missing — it lists the commands a release must pass');
}
for (const item of commands) {
    const run = spawnSync(item.command, { cwd: join(root, item.cwd ?? '.'), shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (run.status === 0) {
        process.stdout.write(`✔ ${item.name}\n`);
        continue;
    }
    const tail = `${run.stdout ?? ''}${run.stderr ?? ''}`.trimEnd().split('\n').slice(-10).map((line) => `    ${line}`).join('\n');
    process.stderr.write(`✖ ${item.name} (exit ${run.status ?? run.signal})\n${tail}\n`);
    problems.push(`${item.name} failed`);
}

if (problems.length > 0) {
    process.stderr.write(`Not ready to tag ${parsed?.tag() ?? version}:\n${problems.map((problem) => `  - ${problem}`).join('\n')}\n`);
    process.exit(1);
}
const previous = released.map((tag) => FrameworkVersion.parse(tag)).filter((item): item is FrameworkVersion => item !== null && !item.preRelease).sort((a, b) => b.compare(a))[0];
const bump = previous === undefined || parsed === null ? 'first release' : `${parsed.bumpFrom(previous)} bump from ${previous.tag()}`;
process.stdout.write(`${parsed?.tag()} is ready to tag (${bump}). Next: commit the notes, git tag ${parsed?.tag()} && git push origin main ${parsed?.tag()}, then the GitHub Release — see RELEASE-PIPELINE.md\n`);
