// CI-FR-05 — ROOMS §2: in Testing (and its documentation pass) REQUIREMENTS.md changes its status and coverage only.
// Status = the status / last-updated lines, the ledger's State column, the §6 verdict; coverage = the Tests lines and the §6 scores.
// Every other line stays byte-identical, and no line is added or removed.
const STATUS_LINES: ReadonlyArray<string> = ['- **Status:**', '- **Last updated at:**', '> **Status:**', '> **Last updated at:**', '- **Tests:**', '**Verdict:**', '**Named exceptions'];
const STATUS_COLUMNS: ReadonlySet<string> = new Set(['State', 'Score', '≥95%?']);
const SEPARATOR = /^\|[\s:|-]+\|$/;

export class RequirementsColumns {
    public changesOutsideStatus(before: string, after: string): Array<string> {
        const old = before.split('\n');
        const next = after.split('\n');
        if (old.length !== next.length) {
            return [`lines added or removed (${old.length} → ${next.length}) — in Testing only status and coverage change`];
        }
        const problems: Array<string> = [];
        let header: ReadonlyArray<string> | null = null;
        next.forEach((line, index) => {
            const following = next[index + 1] ?? '';
            if (this.isRow(line) && SEPARATOR.test(following.trim())) {
                header = this.cells(line);
            } else if (!this.isRow(line)) {
                header = null;
            }
            const previous = old[index] ?? '';
            if (previous === line || this.statusLine(previous, line) || this.statusCells(previous, line, header)) {
                return;
            }
            problems.push(`line ${index + 1}: ${line.trim().slice(0, 80)}`);
        });
        return problems;
    }

    private statusLine(before: string, after: string): boolean {
        return STATUS_LINES.some((prefix) => before.trimStart().startsWith(prefix) && after.trimStart().startsWith(prefix));
    }

    private statusCells(before: string, after: string, header: ReadonlyArray<string> | null): boolean {
        if (header === null || !this.isRow(before) || !this.isRow(after)) {
            return false;
        }
        const old = this.cells(before);
        const next = this.cells(after);
        if (old.length !== next.length || next.length !== header.length) {
            return false;
        }
        return next.every((cell, index) => cell === old[index] || STATUS_COLUMNS.has(header[index] ?? ''));
    }

    private isRow(line: string): boolean {
        return line.trim().startsWith('|');
    }

    private cells(line: string): ReadonlyArray<string> {
        return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
    }
}
