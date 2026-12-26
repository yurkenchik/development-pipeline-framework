import type { OneWayDecision } from '../../../domain/OneWayDecision.ts';
import { Markdown } from './Markdown.ts';

const SECTION = /one-way decisions/i;
const COLUMN = /^one-way\??$/i;

// ENG-FR-20 — the decisions a document marks as hard to reverse: rows with "yes" in a `One-way?` column (ARCHITECTURE.md §5),
// and every row of a "One-way decisions" section (system-design.md §9, optional). Template placeholders are not decisions.
export class OneWayDecisions {
    public of(text: string): Array<OneWayDecision> {
        return new Markdown(text).sections().flatMap((section) => {
            const listed = SECTION.test(section.title);
            return new Markdown(section.lines.map((line) => line.text).join('\n')).tables().flatMap((table) => {
                const flag = table.columns.findIndex((column) => COLUMN.test(this.plain(column)));
                if (flag === -1 && !listed) {
                    return [];
                }
                const named = table.columns.findIndex((column) => /^decision\b/i.test(this.plain(column)));
                return table.rows.filter((row) => flag === -1 || /^y(es)?\b/i.test(this.plain(row.cells[flag] ?? '')))
                    .map((row) => ({ id: this.plain(row.cells[0] ?? ''), decision: this.plain(row.cells[named === -1 ? 1 : named] ?? '') }))
                    .filter((entry) => entry.id.length > 0 || entry.decision.length > 0);
            });
        });
    }

    private plain(cell: string): string {
        return cell.includes('{{') ? '' : cell.replaceAll(/[`*]/g, '').trim();
    }
}
