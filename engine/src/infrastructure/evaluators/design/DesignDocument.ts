import type { InventoryRow } from '../architecture/InventoryRow.ts';
import { ArchitectureDocument } from '../architecture/ArchitectureDocument.ts';
import { Markdown } from '../docs/Markdown.ts';

const SECTIONS: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6, 7, 8];
const CARRIED_FORWARD = 'Corrections touching layering, ports, or the model boundary';

// VAL-FR-06 — system-design.md read in the shape of milestones/02-system-design/_templates/system-design.template.md (OP-V7).
export class DesignDocument {
    public readonly markdown: Markdown;

    public constructor(text: string) {
        this.markdown = new Markdown(text);
    }

    public missingSections(): Array<number> {
        return SECTIONS.filter((number) => this.markdown.section(`${number}.`) === null);
    }

    // The rows of the table under `**label**` in section `number`; with no label, of the section's first table.
    public rows(number: number, label: string | null = null): Array<InventoryRow> {
        const section = this.markdown.section(`${number}.`);
        if (section === null) {
            return [];
        }
        const lines: Array<string> = [];
        let inside = label === null;
        for (const entry of section.lines) {
            if (label !== null && entry.text.startsWith('**')) {
                inside = entry.text.startsWith(`**${label}`);
                continue;
            }
            if (inside) {
                lines.push(entry.text);
            }
        }
        const tables = new Markdown(lines.join('\n')).tables();
        return (tables[0]?.rows ?? []).map((row) => ({ line: row.line, cells: row.cells.map((cell) => ArchitectureDocument.cell(cell)) }));
    }

    public carriedForward(): string | null {
        const line = (this.markdown.section('8.')?.lines ?? []).map((entry) => entry.text).find((text) => text.includes(`**${CARRIED_FORWARD}**`));
        if (line === undefined) {
            return null;
        }
        return ArchitectureDocument.cell(line.slice(line.indexOf(':', line.indexOf(CARRIED_FORWARD)) + 1).replaceAll('**', ''));
    }
}
