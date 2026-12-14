import type { ConstraintResult } from '../domain/ConstraintResult.ts';
import type { GateReport } from '../domain/GateReport.ts';

const TITLE_WIDTH = 42;

// ENG-FR-14 — the ValidationRun report text of ENFORCEMENT-LAYERS.md §5.
export class ReportPrinter {
    public format(report: GateReport): string {
        const header = `ValidationRun::${report.gate}   branch=${report.branch}   stage=${report.stage}`;
        return [header, ...report.results.map((result) => this.line(result)), this.verdictLine(report)].join('\n');
    }

    private line(result: ConstraintResult): string {
        const title = result.title.length > TITLE_WIDTH ? `${result.title.slice(0, TITLE_WIDTH - 1)}…` : result.title;
        const verdict = result.detail.length > 0 ? `${result.verdict.padEnd(20)}${result.detail}` : result.verdict;
        return ` ${result.id.padEnd(5)}  ${title.padEnd(TITLE_WIDTH)}${this.column(result.kinds.join('+'), 13)}${this.column(this.layer(result.layer), 8)}${verdict}`;
    }

    // Pads to the column width, and always leaves at least one space before the next column.
    private column(text: string, width: number): string {
        return text.length < width ? text.padEnd(width) : `${text} `;
    }

    // "1 + 2" → L1+L2 · "2 (CI) · 1 (…)" → L2 · "3/4 — backstopped…" → L3/4
    private layer(text: string): string {
        const primary = (text.replace(/\([^)]*\)/g, '').split(' — ')[0] ?? '').split(' · ')[0] ?? '';
        const parts = primary.split('+').map((part) => part.trim()).filter((part) => /^\d(\/\d)?$/.test(part));
        return parts.length === 0 ? text.trim() : parts.map((part) => `L${part}`).join('+');
    }

    private verdictLine(report: GateReport): string {
        const stays = `→  stage stays at ${report.stage}`;
        const open = report.openItems.length;
        if (report.verdict === 'GatePassed') {
            return `VERDICT: GatePassed  →  ${report.stage} gate passed`;
        }
        if (report.verdict === 'NeedsConsideration') {
            return `VERDICT: NeedsConsideration · ${open} open  ${stays}`;
        }
        const failed = [report.failedBlocking > 0 ? `${report.failedBlocking} Blocking` : '', report.failedShouldFix > 0 ? `${report.failedShouldFix} Should-fix` : '']
            .filter((part) => part.length > 0).join(', ');
        return `VERDICT: GateFailed (${failed})${open > 0 ? ` · ${open} NeedsConsideration open` : ''}  ${stays}`;
    }
}
