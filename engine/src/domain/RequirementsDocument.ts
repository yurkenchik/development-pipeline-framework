import type { DocHeading } from './DocHeading.ts';
import type { LedgerRow } from './LedgerRow.ts';
import type { Requirement } from './Requirement.ts';
import type { RequirementsLedger } from './RequirementsLedger.ts';

const HEADER_FIELDS: ReadonlyArray<string> = ['Feature Code', 'Author / owner', 'Status', 'Last updated at'];
const SECTIONS: ReadonlyArray<number> = [0, 1, 2, 3, 4, 5, 6];
const SECTION = /^## (\d+)\./;
const REQUIREMENT = /^###\s+([A-Z][A-Z0-9]*)-(BR|FR)-(\d+):\s*(.*)$/;
const FIELD = /^- \*\*([^*:]+):\*\*\s*(.*)$/;
const ID_IN_CELL = /^`?([A-Z][A-Z0-9]*-[A-Z]+-\d+)`?$/;

// OP-V6 / VAL-FR-01 — a REQUIREMENTS.md read in the shape of the Milestone 1 template. Pure: text in, structure out.
// A doc not in the template's shape reports shapeProblems(); the checks refuse to judge it.
export class RequirementsDocument {
    public readonly header: ReadonlyMap<string, string>;
    public readonly sections: ReadonlySet<number>;
    public readonly requirements: ReadonlyArray<Requirement>;
    public readonly unidentified: ReadonlyArray<DocHeading>;
    public readonly decisionIds: ReadonlyArray<string | null>;
    public readonly ledger: RequirementsLedger;

    private constructor(header: Map<string, string>, sections: Set<number>, requirements: Array<Requirement>, unidentified: Array<DocHeading>,
        decisionIds: Array<string | null>, ledger: RequirementsLedger) {
        this.header = header;
        this.sections = sections;
        this.requirements = requirements;
        this.unidentified = unidentified;
        this.decisionIds = decisionIds;
        this.ledger = ledger;
    }

    public static parse(text: string): RequirementsDocument {
        const lines = text.split('\n').map((line) => line.trimEnd());
        const header = new Map<string, string>();
        const sections = new Set<number>();
        const requirements: Array<Requirement> = [];
        const unidentified: Array<DocHeading> = [];
        const decisionIds: Array<string | null> = [];
        let ledgerColumns: Array<string> = [];
        const ledgerRows: Array<LedgerRow> = [];
        let section: number | null = null;
        let block: { start: number; lines: Array<string>; match: RegExpExecArray; section: number } | null = null;

        const close = (): void => {
            if (block !== null) {
                requirements.push(RequirementsDocument.requirement(block.match, block.section, block.start, block.lines));
                block = null;
            }
        };
        lines.forEach((line, index) => {
            const number = index + 1;
            const sectionMatch = SECTION.exec(line);
            if (line.startsWith('## ')) {
                close();
                section = sectionMatch === null ? null : Number(sectionMatch[1]);
                if (section !== null) {
                    sections.add(section);
                }
                return;
            }
            if (section === null) {
                const field = FIELD.exec(line);
                if (field !== null && !header.has((field[1] as string).trim())) {
                    header.set((field[1] as string).trim(), (field[2] as string).trim());
                }
                return;
            }
            if (section === 1 || section === 2) {
                if (line.startsWith('### ')) {
                    close();
                    const match = REQUIREMENT.exec(line);
                    if (match === null) {
                        unidentified.push({ text: line.slice(4).trim(), line: number });
                    } else {
                        block = { start: number, lines: [], match, section };
                    }
                    return;
                }
                if (block !== null && line !== '---') {
                    block.lines.push(line);
                }
                return;
            }
            const cells = RequirementsDocument.cells(line);
            if (cells === null) {
                return;
            }
            if (section === 3 && !RequirementsDocument.isHeaderRow(cells, 'ID')) {
                decisionIds.push(ID_IN_CELL.exec(cells[0] ?? '')?.[1] ?? null);
            }
            if (section === 5) {
                if (RequirementsDocument.isHeaderRow(cells, 'Requirement')) {
                    ledgerColumns = cells;
                } else {
                    ledgerRows.push({ requirement: ID_IN_CELL.exec(cells[0] ?? '')?.[1] ?? (cells[0] ?? ''), cells, line: number });
                }
            }
        });
        close();
        return new RequirementsDocument(header, sections, requirements, unidentified, decisionIds, { columns: ledgerColumns, rows: ledgerRows });
    }

    // The requirements still in force: what rounds, acceptance, tests, the ledger and coverage are asked of.
    public get active(): ReadonlyArray<Requirement> {
        return this.requirements.filter((requirement) => requirement.retired === null);
    }

    // The feature code without its backticks; '' when not declared.
    public get featureCode(): string {
        return RequirementsDocument.filled(this.header.get('Feature Code') ?? '').replaceAll('`', '').split(/\s/)[0] ?? '';
    }

    public get owner(): string {
        return RequirementsDocument.filled(this.header.get('Author / owner') ?? '');
    }

    // OP-V6 — the header fields and the numbered sections of the template.
    public shapeProblems(): Array<string> {
        return [
            ...HEADER_FIELDS.filter((field) => !this.header.has(field)).map((field) => `header field "${field}" missing`),
            ...SECTIONS.filter((number) => !this.sections.has(number)).map((number) => `section "## ${number}." missing`),
        ];
    }

    // A value still holding a template {{placeholder}} is empty.
    public static filled(value: string): string {
        return value.includes('{{') ? '' : value.trim();
    }

    private static requirement(match: RegExpExecArray, section: number, line: number, lines: Array<string>): Requirement {
        const fields = new Map<string, string>();
        const prose: Array<string> = [];
        let last: string | null = null;
        for (const entry of lines) {
            const field = FIELD.exec(entry);
            if (field !== null) {
                last = (field[1] as string).trim();
                fields.set(last, (field[2] as string).trim());
            } else if (last !== null && /^\s+\S/.test(entry)) {
                // G1 — an indented line under a field continues it (a Given / When / Then list under Acceptance).
                fields.set(last, `${fields.get(last) ?? ''} ${entry.trim()}`.trim());
            } else if (entry.trim().length > 0 && !entry.trim().startsWith('<!--')) {
                last = null;
                prose.push(entry.trim());
            }
        }
        const id = `${match[1]}-${match[2]}-${match[3]}`;
        const tests = RequirementsDocument.filled(fields.get('Tests') ?? '');
        const body = [`### ${id}: ${match[4]}`, ...lines.filter((entry) => !entry.startsWith('- **Re-validation:**'))].join('\n').trim();
        return {
            id,
            code: match[1] as string,
            kind: match[2] as 'BR' | 'FR',
            section,
            title: (match[4] as string).trim(),
            line,
            prose: prose.join(' '),
            fields,
            testIds: [...tests.matchAll(/`([^`]+)`/g)].map((found) => found[1] as string),
            body,
            retired: fields.has('Retired') ? (fields.get('Retired') as string) : null,
        };
    }

    private static cells(line: string): Array<string> | null {
        const trimmed = line.trim();
        if (!trimmed.startsWith('|') || /^\|[\s|:-]+\|$/.test(trimmed)) {
            return null;
        }
        return trimmed.slice(1, trimmed.endsWith('|') ? -1 : undefined).split('|').map((cell) => cell.trim());
    }

    private static isHeaderRow(cells: Array<string>, first: string): boolean {
        return (cells[0] ?? '') === first;
    }
}
