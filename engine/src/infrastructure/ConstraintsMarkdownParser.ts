import type { CheckKind } from '../domain/CheckKind.ts';
import type { Constraint } from '../domain/Constraint.ts';
import type { Severity } from '../domain/Severity.ts';

const KINDS: ReadonlyArray<CheckKind> = ['mechanical', 'evidence', 'attestation', 'judgment'];
const RULE_ID = /\b[A-Z]{3}-\d{3}\b/g;
const BLOCK_HEADING = /^### ([A-Z]{2}-\d{2}) — (.+)$/;

// ENG-FR-11 — reads one CONSTRAINTS.md: `### ID — title` blocks (Rules / Check / Layer bullets) under "Blocking constraints",
// and the `| ID | Constraint | Rules | Severity | Check |` table under "Should-fix and Hardening constraints".
export class ConstraintsMarkdownParser {
    public parse(markdown: string, milestone: number, gate: string): Array<Constraint> {
        const constraints: Array<Constraint> = [];
        let section = '';
        let block: { id: string; title: string; rules: string; check: string; layer: string } | null = null;
        const flush = (): void => {
            if (block !== null) {
                constraints.push(this.constraint(block.id, block.title, milestone, gate, 'Blocking', block.rules, block.check, block.layer));
                block = null;
            }
        };
        for (const line of markdown.split('\n')) {
            if (line.startsWith('## ')) {
                flush();
                section = line;
                continue;
            }
            if (section.includes('Blocking constraints')) {
                const heading = BLOCK_HEADING.exec(line);
                if (heading !== null) {
                    flush();
                    block = { id: heading[1] as string, title: (heading[2] as string).trim(), rules: '', check: '', layer: '' };
                } else if (block !== null) {
                    const field = /^- \*\*(Rules|Check|Layer):\*\* (.*)$/.exec(line);
                    if (field !== null) {
                        const key = (field[1] as string).toLowerCase() as 'rules' | 'check' | 'layer';
                        block[key] = field[2] as string;
                    }
                }
            } else if (section.includes('Should-fix and Hardening')) {
                const cells = line.split('|').map((cell) => cell.trim());
                if (cells.length >= 7 && /^[A-Z]{2}-\d{2}$/.test(cells[1] as string)) {
                    const severity = (cells[4] as string).startsWith('Hardening') ? 'Hardening' : 'Should-fix';
                    constraints.push(this.constraint(cells[1] as string, cells[2] as string, milestone, gate, severity, cells[3] as string, cells[5] as string, ''));
                }
            }
        }
        flush();
        return constraints;
    }

    private constraint(id: string, title: string, milestone: number, gate: string, severity: Severity, rules: string, check: string, layer: string): Constraint {
        return { id, milestone, gate, severity, title, rules: [...rules.matchAll(RULE_ID)].map((match) => match[0]), kinds: this.kinds(check), layer: layer.trim() };
    }

    // "mixed" = mechanical + judgment; otherwise every kind word the check names, in canonical order.
    private kinds(check: string): Array<CheckKind> {
        const lower = check.toLowerCase();
        if (lower.startsWith('mixed')) {
            return ['mechanical', 'judgment'];
        }
        return KINDS.filter((kind) => lower.includes(kind));
    }
}
