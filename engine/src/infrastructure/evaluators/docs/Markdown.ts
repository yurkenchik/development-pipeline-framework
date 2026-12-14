import type { MarkdownSection } from './MarkdownSection.ts';
import type { MarkdownTable } from './MarkdownTable.ts';

const SEPARATOR = /^\|[\s|:-]+\|$/;

// VAL-FR-04 / VAL-FR-05 — the little markdown reading the documentation checks need: sections, tables, `**Field:**` values.
export class Markdown {
    private readonly lines: ReadonlyArray<string>;

    public constructor(text: string) {
        this.lines = text.split('\n').map((line) => line.trimEnd());
    }

    public sections(): Array<MarkdownSection> {
        const sections: Array<{ title: string; line: number; lines: Array<{ line: number; text: string }> }> = [{ title: '', line: 1, lines: [] }];
        this.lines.forEach((text, index) => {
            if (text.startsWith('## ')) {
                sections.push({ title: text.slice(3).trim(), line: index + 1, lines: [] });
            } else {
                sections[sections.length - 1]?.lines.push({ line: index + 1, text });
            }
        });
        return sections;
    }

    public section(prefix: string): MarkdownSection | null {
        return this.sections().find((section) => section.title.startsWith(prefix)) ?? null;
    }

    public tables(): Array<MarkdownTable> {
        const tables: Array<{ line: number; columns: Array<string>; rows: Array<{ line: number; cells: Array<string> }> }> = [];
        let current: { line: number; columns: Array<string>; rows: Array<{ line: number; cells: Array<string> }> } | null = null;
        this.lines.forEach((text, index) => {
            const trimmed = text.trim();
            if (!trimmed.startsWith('|')) {
                current = null;
                return;
            }
            if (SEPARATOR.test(trimmed)) {
                return;
            }
            const cells = Markdown.cells(trimmed);
            if (current === null) {
                current = { line: index + 1, columns: cells, rows: [] };
                tables.push(current);
            } else {
                current.rows.push({ line: index + 1, cells });
            }
        });
        return tables;
    }

    // The first `**Name:**` value in the first `limit` lines (banner headers), or anywhere when limit is omitted.
    public field(name: string, limit = this.lines.length): string | null {
        const pattern = new RegExp(`\\*\\*${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}:\\*\\*\\s*([^·]*)`);
        for (const text of this.lines.slice(0, limit)) {
            const match = pattern.exec(text);
            if (match !== null) {
                return (match[1] ?? '').trim();
            }
        }
        return null;
    }

    public text(): ReadonlyArray<string> {
        return this.lines;
    }

    public static cells(row: string): Array<string> {
        return row.slice(1, row.endsWith('|') ? -1 : undefined).split('|').map((cell) => cell.trim());
    }
}
