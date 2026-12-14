import type { CiResult } from '../domain/CiResult.ts';

// CI-FR-01 — the ValidationRun::CI report: one line per check, then the full gate report of every check that failed.
export class CiPrinter {
    public format(result: CiResult, reportText: (path: string) => string): string {
        const lines = [`ValidationRun::CI · ${result.branch} · ${result.verdict}`];
        for (const check of result.checks) {
            lines.push(`  ${check.verdict.padEnd(15)} ${check.name}: ${check.summary}`);
        }
        for (const check of result.checks) {
            if (check.verdict === 'GateFailed' && check.report !== undefined) {
                lines.push('', `--- ${check.name} ---`, reportText(check.report));
            }
        }
        return lines.join('\n');
    }
}
