import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { InventoryRow } from './architecture/InventoryRow.ts';
import { ArchitectureDocument } from './architecture/ArchitectureDocument.ts';
import { DesignDocument } from './design/DesignDocument.ts';
import { DocsTree } from './docs/DocsTree.ts';
import { Markdown } from './docs/Markdown.ts';

const SHOWN = 12;
const APPROACHES: ReadonlyArray<string> = ['layered', 'hexagonal', 'event-driven', 'request/response', 'pipeline', 'state-machine', 'batch', 'crud'];
const MARK = /\b(VERIFIED|VENDOR-CLAIMED|OWNER-STATED|ASSUMED)\b/;
const PASSES: ReadonlyArray<string> = ['approach-conformance', 'pattern-fit', 'component-fit', 'boundary-integrity', 'invariant-safety', 'blast-radius'];
const VERDICTS: ReadonlyArray<string> = ['SOUND', 'SOUND-WITH-CONDITIONS', 'UNSOUND', 'NOT-READY'];
const CORRECTION_FIELDS: ReadonlyArray<string> = ['Finding', 'Proposal', 'Cost', 'Verdict-if-ignored'];

// VAL-FR-06 — the Milestone 2 checks a script can decide (slice V3, design half): the system design's entries and the
// validation-pass records. What each leaves to judgment is named in milestones/02-system-design/CONSTRAINTS.md (OP-V3).
export class DesignEvaluators {
    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            this.evidence('SD-01', (doc) => this.preconditions(doc)),
            { constraintId: 'SD-03', kind: 'evidence' as CheckKind, evaluate: (context: EvaluationContext): KindResult => this.verdict(this.passes(context)) },
            this.evidence('SD-05', (doc) => this.features(doc)),
            this.evidence('SD-05', (doc) => this.flags(doc), 'mechanical'),
            this.evidence('SD-06', (doc) => this.seams(doc)),
            this.evidence('SD-08', (doc) => this.effects(doc)),
            this.evidence('SD-09', (doc) => this.inventory(doc)),
        ];
    }

    // VAL-FR-06 · SD-01 (DSN-001..004) — a recognised approach per component, boundaries and flow drawn, a guardian from §1 per
    // invariant, and no ASSUMED inventory entry relied on.
    private preconditions(doc: DesignDocument): Array<string> {
        const problems: Array<string> = [];
        const components = doc.rows(1);
        if (components.length === 0) {
            problems.push('§1 maps no component');
        }
        for (const row of components) {
            const approach = (row.cells[2] ?? '').toLowerCase();
            if (!APPROACHES.some((name) => approach.includes(name))) {
                problems.push(`component ${row.cells[0]} names no recognised design approach ("${row.cells[2] ?? ''}")`);
            }
        }
        if (doc.rows(2, 'Boundaries').length === 0) {
            problems.push('§2 draws no boundary');
        }
        if (doc.rows(3).length === 0) {
            problems.push('§3 draws no data & control flow');
        }
        const names = new Set(components.map((row) => row.cells[0] ?? ''));
        for (const row of doc.rows(4)) {
            // G1 — a rule two components guard together names both: "A + B", "A, B" or "A and B".
            const guardians = (row.cells[1] ?? '').split(/\s*(?:\+|,|\band\b)\s*/).map((name) => name.trim()).filter((name) => name.length > 0);
            if (guardians.length === 0) {
                problems.push(`invariant "${row.cells[0]}" names no guardian`);
            }
            for (const guardian of guardians.filter((name) => !names.has(name))) {
                problems.push(`invariant "${row.cells[0]}" is guarded by ${guardian}, which is not a component in §1`);
            }
        }
        for (const row of [...doc.rows(7, 'Components'), ...doc.rows(7, 'Patterns')]) {
            if (/ASSUMED/.test(row.cells[row.cells.length - 1] ?? '')) {
                problems.push(`the design relies on an ASSUMED inventory entry: ${row.cells[0]} — confirm it or remove the dependency`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · SD-03 (DSN-007..009) — one record per validation pass, in the template's shape; each cited CORRECTION complete;
    // UNSOUND or NOT-READY fails. An uncited finding is dropped, never gated on. The findings themselves are the judgment part.
    private passes(context: EvaluationContext): Array<string> {
        const folder = `.pipeline/evidence/${context.branchSlug}/system-design`;
        const tree = new DocsTree(context.hostRoot, context.docsHome ?? 'docs', scopeOf(context));
        const problems: Array<string> = [];
        for (const pass of PASSES) {
            const path = `${folder}/pass-${pass}.md`;
            const text = tree.read(path);
            if (text === null) {
                problems.push(`${path} missing`);
                continue;
            }
            const record = new Markdown(text);
            const verdict = (record.field('Verdict') ?? '').trim();
            if (!VERDICTS.includes(verdict)) {
                problems.push(`${path}: verdict is not one of ${VERDICTS.join(' / ')}`);
            } else if (verdict === 'UNSOUND') {
                problems.push(`${path}: verdict UNSOUND — the design fails this pass`);
            } else if (verdict === 'NOT-READY') {
                problems.push(`${path}: verdict NOT-READY — a design precondition is missing (SD-01)`);
            }
            const lines = text.split('\n');
            const starts = lines.flatMap((line, index) => (/^### CORRECTION/.test(line) ? [index] : []));
            if (starts.length === 0 && !/No findings\./.test(text)) {
                problems.push(`${path}: neither "No findings." nor a CORRECTION`);
            }
            starts.forEach((start, position) => {
                const block = new Markdown(lines.slice(start, starts[position + 1] ?? lines.length).join('\n'));
                const id = /C-\d+/.exec(lines[start] ?? '')?.[0] ?? 'C-?';
                if (ArchitectureDocument.cell(block.field('Cites') ?? '').length === 0) {
                    return;
                }
                for (const field of CORRECTION_FIELDS.filter((name) => ArchitectureDocument.cell(block.field(name) ?? '').length === 0)) {
                    problems.push(`${path} ${id}: no ${field}`);
                }
            });
        }
        return problems;
    }

    // VAL-FR-06 · SD-05 (ISO-020, mechanical) — every feature has exactly one flag, and no flag governs two features.
    private flags(doc: DesignDocument): Array<string> {
        const problems: Array<string> = [];
        const byFlag = new Map<string, Array<string>>();
        for (const row of doc.rows(2, 'Features')) {
            const feature = row.cells[0] ?? '';
            const flags = ArchitectureDocument.list(row.cells[2] ?? '');
            if (flags.length !== 1) {
                problems.push(`feature ${feature} has ${flags.length} flags — exactly one`);
            }
            for (const flag of flags) {
                byFlag.set(flag, [...(byFlag.get(flag) ?? []), feature]);
            }
        }
        for (const [flag, owners] of byFlag) {
            if (owners.length > 1) {
                problems.push(`flag ${flag} governs ${owners.length} features (${owners.join(', ')}) — one flag, one feature`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · SD-05 (ISO-030, ISO-042, ISO-049, evidence) — a boundary and a disabled path per feature, a component and a
    // failure story per external dependency, a handling per boundary.
    private features(doc: DesignDocument): Array<string> {
        const problems: Array<string> = [];
        for (const row of doc.rows(2, 'Features')) {
            const feature = row.cells[0] ?? '';
            if (ArchitectureDocument.isNone(row.cells[1] ?? '')) {
                problems.push(`feature ${feature} declares no boundary (folder / module)`);
            }
            if ((row.cells[3] ?? '').length === 0) {
                problems.push(`feature ${feature} documents no disabled path for its data`);
            }
        }
        for (const row of doc.rows(2, 'External dependencies')) {
            if ((row.cells[1] ?? '').length === 0) {
                problems.push(`dependency ${row.cells[0]} names no component that needs it`);
            }
            if ((row.cells[2] ?? '').length === 0) {
                problems.push(`dependency ${row.cells[0]} has no failure story`);
            }
        }
        for (const row of doc.rows(2, 'Boundaries').filter((entry) => (entry.cells[3] ?? '').length === 0)) {
            problems.push(`boundary ${row.cells[0]} does not say how it is handled`);
        }
        return problems;
    }

    // VAL-FR-06 · SD-06 (TST-023) — the seams under test are written down: where, and whether real or faked.
    private seams(doc: DesignDocument): Array<string> {
        const rows = doc.rows(6);
        if (rows.length === 0) {
            return ['§6 writes down no seam'];
        }
        return rows.flatMap((row) => [
            ...((row.cells[1] ?? '').length === 0 ? [`seam ${row.cells[0]} does not say what it sits between`] : []),
            ...((row.cells[2] ?? '').length === 0 ? [`seam ${row.cells[0]} does not say whether it is real or faked in tests`] : []),
        ]);
    }

    // VAL-FR-06 · SD-08 (ARC-087, ARC-104 evidence) — effects numbered in order per use-case with failure semantics; every event
    // lists its payload and its contract version. Whether a payload is self-sufficient stays judgment.
    private effects(doc: DesignDocument): Array<string> {
        const problems: Array<string> = [];
        const byUseCase = new Map<string, Array<InventoryRow>>();
        for (const row of doc.rows(5, 'Effect order')) {
            const useCase = row.cells[1] ?? '';
            byUseCase.set(useCase, [...(byUseCase.get(useCase) ?? []), row]);
        }
        for (const [useCase, rows] of byUseCase) {
            const numbers = rows.map((row) => row.cells[0] ?? '');
            if (numbers.some((number, index) => number !== String(index + 1))) {
                problems.push(`${useCase}: effects are not numbered 1, 2, … in order (${numbers.join(', ')})`);
            }
            for (const row of rows.filter((entry) => (entry.cells[3] ?? '').length === 0)) {
                problems.push(`${useCase} effect ${row.cells[0]} states no failure semantics`);
            }
        }
        for (const row of doc.rows(5, 'Events')) {
            if ((row.cells[1] ?? '').length === 0) {
                problems.push(`event ${row.cells[0]} lists no payload`);
            }
            if ((row.cells[2] ?? '').length === 0) {
                problems.push(`event ${row.cells[0]} has no contract version`);
            }
        }
        return problems;
    }

    // VAL-FR-06 · SD-09 (DSN-005, DSN-010) — every inventory entry cites where it was seen and carries a provenance mark; §8
    // states the corrections carried forward to Architecture (each, or "none").
    private inventory(doc: DesignDocument): Array<string> {
        const problems: Array<string> = [];
        for (const row of [...doc.rows(7, 'Components'), ...doc.rows(7, 'Patterns')]) {
            const provenance = row.cells[row.cells.length - 1] ?? '';
            const seenAt = row.cells[row.cells.length - 2] ?? '';
            if (!MARK.test(provenance)) {
                problems.push(`inventory entry ${row.cells[0]} has no provenance mark`);
            }
            if (seenAt.length === 0) {
                problems.push(`inventory entry ${row.cells[0]} cites no place it was seen`);
            }
        }
        const carried = doc.carriedForward();
        if (carried === null || carried.length === 0) {
            problems.push('§8 does not state the corrections carried forward (each, or "none")');
        }
        return problems;
    }

    private evidence(constraintId: string, check: (doc: DesignDocument) => Array<string>, kind: CheckKind = 'evidence'): CheckEvaluator {
        return {
            constraintId,
            kind,
            evaluate: (context: EvaluationContext): KindResult => {
                if (context.docsHome === null) {
                    return { verdict: 'GateFailed', detail: 'pipeline.profile names no Documentation home' };
                }
                const tree = new DocsTree(context.hostRoot, context.docsHome, scopeOf(context));
                const paths = tree.branchWorkspaces().map((workspace) => `${workspace}/system-design.md`).filter((path) => tree.exists(path));
                if (paths.length === 0) {
                    return { verdict: 'GateFailed', detail: `no system-design.md under ${tree.home}/ changed on this branch (since its merge-base with ${tree.base})` };
                }
                const problems = paths.flatMap((path) => {
                    const doc = new DesignDocument(tree.read(path) ?? '');
                    const missing = doc.missingSections();
                    if (missing.length > 0) {
                        return [`not in template shape: ${path}: ${missing.map((number) => `section "## ${number}." missing`).join(', ')}`];
                    }
                    return check(doc).map((problem) => `${path}: ${problem}`);
                });
                return this.verdict(problems);
            },
        };
    }

    private verdict(problems: ReadonlyArray<string>): KindResult {
        if (problems.length === 0) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const shown = problems.slice(0, SHOWN).join('; ');
        return { verdict: 'GateFailed', detail: problems.length > SHOWN ? `${shown}; … and ${problems.length - SHOWN} more` : shown };
    }
}
