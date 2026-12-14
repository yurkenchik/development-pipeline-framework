import type { ContextInventory } from './ContextInventory.ts';
import type { InventoryRow } from './InventoryRow.ts';
import { Markdown } from '../docs/Markdown.ts';

const TABLE_LABELS: ReadonlyArray<[string, keyof Omit<ContextInventory, 'context' | 'line'>]> = [
    ['Aggregates', 'aggregates'], ['Use-cases', 'useCases'], ['Ports', 'ports'], ['Repositories', 'repositories'], ['Domain events', 'events'],
];

// VAL-FR-06 — an ARCHITECTURE.md read in the shape of milestones/03-architecture/_templates/ARCHITECTURE.template.md (OP-V6).
// Cells come back without backticks; '' for an empty cell or a {{placeholder}}; '—' and 'n/a' are kept as written.
export class ArchitectureDocument {
    public readonly contextMap: ReadonlyArray<InventoryRow>;
    public readonly sharedKernel: string | null;
    public readonly inventories: ReadonlyArray<ContextInventory>;
    public readonly compositionRoots: ReadonlyArray<InventoryRow>;
    public readonly edgeAuthentication: string | null;

    public constructor(text: string) {
        const markdown = new Markdown(text);
        const section = (number: number): string => (markdown.section(`${number}.`)?.lines ?? []).map((line) => line.text).join('\n');
        const offset = (number: number): number => markdown.section(`${number}.`)?.line ?? 0;
        this.contextMap = this.rows(section(1), offset(1));
        this.sharedKernel = this.bullet(section(1), 'Shared kernel');
        this.inventories = this.inventory(section(2), offset(2));
        this.compositionRoots = this.rows(section(3), offset(3));
        this.edgeAuthentication = this.bullet(section(4), 'Authentication / coarse authorization at the edge');
    }

    public static cell(value: string | undefined): string {
        const text = (value ?? '').replaceAll('`', '').trim();
        return text.includes('{{') ? '' : text;
    }

    // '' / '—' / '-' / 'n/a' → none.
    public static isNone(value: string): boolean {
        return ['', '—', '-', 'n/a'].includes(value.toLowerCase());
    }

    public static list(value: string): Array<string> {
        return ArchitectureDocument.isNone(value) ? [] : value.split(/[,·]/).map((entry) => entry.trim()).filter((entry) => entry.length > 0);
    }

    private rows(text: string, offset: number): Array<InventoryRow> {
        return new Markdown(text).tables().flatMap((table) => table.rows)
            .map((row) => ({ line: row.line + offset, cells: row.cells.map((cell) => ArchitectureDocument.cell(cell)) }));
    }

    private bullet(text: string, label: string): string | null {
        const line = text.split('\n').find((entry) => entry.includes(`**${label}**`) || entry.includes(`**${label}:**`));
        if (line === undefined) {
            return null;
        }
        return ArchitectureDocument.cell(line.slice(line.indexOf(':', line.indexOf(label) + label.length) + 1).replaceAll('**', ''));
    }

    private inventory(text: string, offset: number): Array<ContextInventory> {
        const lines = text.split('\n');
        const starts = lines.flatMap((line, index) => (/^### /.test(line) ? [index] : []));
        return starts.map((start, position) => {
            const block = lines.slice(start, starts[position + 1] ?? lines.length);
            const context = ArchitectureDocument.cell(/`([^`]+)`/.exec(block[0] ?? '')?.[1] ?? (block[0] ?? '').replace(/^###\s+[\d.x]*\s*/, ''));
            const tables: Record<string, Array<InventoryRow>> = { aggregates: [], useCases: [], ports: [], repositories: [], events: [] };
            let label: string | null = null;
            const chunk: Array<string> = [];
            const flush = (at: number): void => {
                if (label !== null) {
                    tables[label] = this.rows(chunk.join('\n'), offset + start + at);
                }
                chunk.length = 0;
            };
            let chunkStart = 0;
            block.forEach((line, index) => {
                const found = TABLE_LABELS.find(([name]) => line.startsWith(`**${name}`));
                if (found !== undefined) {
                    flush(chunkStart);
                    label = found[1];
                    chunkStart = index + 1;
                } else if (label !== null) {
                    chunk.push(line);
                }
            });
            flush(chunkStart);
            return {
                context,
                line: offset + start + 1,
                aggregates: tables['aggregates'] ?? [],
                useCases: tables['useCases'] ?? [],
                ports: tables['ports'] ?? [],
                repositories: tables['repositories'] ?? [],
                events: tables['events'] ?? [],
            };
        });
    }
}
