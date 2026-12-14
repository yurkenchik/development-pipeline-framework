#!/usr/bin/env node
// CI-FR-12 — the GitHub side of `pipeline ci`: run the engine on the PR branch, turn its verdict into annotations
// and a job summary, exit with the engine's code (0 pass · 1 fail · 2 cannot judge — never a pass).
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../../engine/src/cli/cli.ts', import.meta.url));
const MARK = { GatePassed: '✅', GateFailed: '❌', NeedsConsideration: '⚠️', TradeOffApplied: '↔️' };

// Workflow commands treat %, CR and LF specially.
function escape(text) {
    return String(text).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
}

function cell(text) {
    return String(text).replaceAll('|', '\\|').replaceAll('\n', ' ');
}

// CI-FR-12 — one ::error per failed check, so the PR shows what blocked it without opening the log.
export function annotations(result) {
    const errors = result.checks.filter((check) => check.verdict === 'GateFailed')
        .map((check) => `::error title=pipeline · ${check.name}::${escape(check.summary)}`);
    // DST-FR-17 — a newer framework release is a warning, never an error.
    return typeof result.notice === 'string' ? [...errors, `::warning title=pipeline · framework::${escape(result.notice)}`] : errors;
}

// CI-FR-12 — the job summary: one row per check, failed reports folded in, human records always shown (OP-C1).
export function summary(result) {
    const lines = [
        `## ValidationRun::CI · ${result.branch} · ${MARK[result.verdict] ?? ''} ${result.verdict}`,
        '',
        '| Check | Verdict | Summary |',
        '|-------|---------|---------|',
        ...result.checks.map((check) => `| ${cell(check.name)} | ${MARK[check.verdict] ?? ''} ${check.verdict} | ${cell(check.summary)} |`),
    ];
    for (const check of result.checks.filter((item) => item.reportText !== undefined)) {
        lines.push('', `<details><summary>${check.name} — full report</summary>`, '', '```text', check.reportText, '```', '', '</details>');
    }
    if (typeof result.notice === 'string') {
        lines.push('', ...result.notice.split('\n').map((line) => `> ${line}`));
    }
    const human = result.checks.find((check) => check.name === 'Human records');
    if (human !== undefined) {
        lines.push('', '### For the reviewer (OP-C1)', '', human.summary);
    }
    return `${lines.join('\n')}\n`;
}

function main() {
    const env = process.env;
    const branch = env.GITHUB_HEAD_REF ?? '';
    if (branch.length === 0) {
        console.log('::error title=pipeline::GITHUB_HEAD_REF is empty — run on pull_request (the PR branch names the run)');
        return 2;
    }
    const args = [CLI, 'ci', '--json', '--branch', branch];
    if ((env.GITHUB_BASE_REF ?? '').length > 0) {
        args.push('--base', env.GITHUB_BASE_REF);
    }
    if ((env.PIPELINE_CI_CACHE ?? '').length > 0) {
        args.push('--cache', env.PIPELINE_CI_CACHE);
    }
    const run = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let result = null;
    try {
        result = run.status === 0 || run.status === 1 ? JSON.parse(run.stdout) : null;
    } catch {
        result = null;
    }
    if (result === null) {
        const reason = `${run.stderr ?? ''}${run.stdout ?? ''}`.trim() || `the engine exited ${run.status ?? run.signal}`;
        console.log(`::error title=pipeline::${escape(reason)}`);
        process.stderr.write(`${reason}\n`);
        return run.status === 0 || run.status === 1 || run.status === null ? 2 : run.status;
    }
    for (const line of annotations(result)) {
        console.log(line);
    }
    const text = summary(result);
    console.log(text);
    if ((env.GITHUB_STEP_SUMMARY ?? '').length > 0) {
        appendFileSync(env.GITHUB_STEP_SUMMARY, text);
    }
    return run.status;
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
    process.exitCode = main();
}
