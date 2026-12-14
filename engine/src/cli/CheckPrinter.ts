import type { CheckResult } from '../application/CheckAllRuns.ts';

// SKL-FR-01 — the ValidationRun::Check report: per run, one line per gate; then the full report of every failed gate.
export class CheckPrinter {
    public format(result: CheckResult, reportText: (path: string) => string): string {
        const count = `${result.runs.length} run${result.runs.length === 1 ? '' : 's'}`;
        const lines = [`ValidationRun::Check · ${count} · ${result.verdict}`];
        if (result.runs.length === 0) {
            lines.push('  no pipeline runs in this tree — nothing to audit');
        }
        for (const run of result.runs) {
            lines.push(`${run.branch} — ${run.state}`, ...run.checks.map((check) => `  ${check.verdict.padEnd(15)} ${check.name}: ${check.summary}`));
        }
        for (const run of result.runs) {
            for (const check of run.checks.filter((item) => item.verdict === 'GateFailed' && item.report !== undefined)) {
                lines.push('', `--- ${run.branch} · ${check.name} ---`, reportText(check.report as string));
            }
        }
        return lines.join('\n');
    }
}
