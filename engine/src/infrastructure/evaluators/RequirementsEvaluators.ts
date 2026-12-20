import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { Requirement } from '../../domain/Requirement.ts';
import type { RequirementsDocFile } from './RequirementsDocFile.ts';
import type { RequirementsWorkspace } from './RequirementsWorkspace.ts';
import { RequirementsDocument } from '../../domain/RequirementsDocument.ts';
import { RequirementsDocEvaluator } from './RequirementsDocEvaluator.ts';

const SHOWN = 12;
const ROUND_COLUMN = /^R(\d+)\s*(.*)$/;
const PASSED = '✅';
const OUTCOME_PARTS = 5;
const RETIREMENT = /^(?:superseded by|merged into|deferred\b|dropped\b)/i;
const SUCCESSOR = /^(?:superseded by|merged into)\s+`?([A-Z][A-Z0-9]*-(?:BR|FR)-\d+)`?/i;
const SUPERSEDED_BY = /superseded by `?([A-Z][A-Z0-9]*-(?:BR|FR)-\d+)`?/i;

// VAL-FR-01..03 — the Milestone 1 checks a script can decide (slice V1). What each leaves to judgment is named in
// milestones/01-requirements-compliance/CONSTRAINTS.md (OP-V3).
export class RequirementsEvaluators {
    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            new RequirementsDocEvaluator('RC-01', 'mechanical', (docs, workspace) => this.singleSource(docs, workspace)),
            new RequirementsDocEvaluator('RC-02', 'mechanical', (docs, workspace) => this.identified(docs, workspace)),
            new RequirementsDocEvaluator('RC-03', 'mechanical', (docs) => this.classified(docs)),
            new RequirementsDocEvaluator('RC-04', 'mechanical', (docs) => this.acceptanceAndTests(docs)),
            new RequirementsDocEvaluator('RC-09', 'evidence', (docs) => this.rounds(docs)),
            new RequirementsDocEvaluator('RC-09', 'mechanical', (docs, workspace) => this.roundsReset(docs, workspace)),
            new RequirementsDocEvaluator('RC-10', 'mechanical', (docs, workspace) => this.newScope(docs, workspace)),
            new RequirementsDocEvaluator('RC-11', 'mechanical', (docs) => this.complete(docs)),
            new RequirementsDocEvaluator('RC-14', 'evidence', (docs) => this.ledger(docs)),
            new RequirementsDocEvaluator('RC-15', 'evidence', (docs) => this.predictedOutcome(docs)),
            new RequirementsDocEvaluator('RC-16', 'mechanical', (docs, workspace) => this.scopeAndLifecycle(docs, workspace)),
        ];
    }

    // VAL-FR-01 · RC-01 — one doc per feature code across the repo; every ID defined once; IDs carry their doc's code.
    private singleSource(docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace): KindResult {
        const problems: Array<string> = [];
        const byCode = new Map<string, Array<string>>();
        const byId = new Map<string, Array<string>>();
        for (const file of workspace.all()) {
            const code = file.doc.featureCode;
            if (code.length > 0) {
                byCode.set(code, [...(byCode.get(code) ?? []), file.path]);
            }
            for (const requirement of file.doc.requirements) {
                byId.set(requirement.id, [...(byId.get(requirement.id) ?? []), file.path]);
            }
        }
        const branchPaths = new Set(docs.map((file) => file.path));
        for (const [code, paths] of byCode) {
            if (paths.length > 1 && paths.some((path) => branchPaths.has(path))) {
                problems.push(`feature code ${code} is declared in ${paths.length} docs: ${paths.join(', ')}`);
            }
        }
        for (const [id, paths] of byId) {
            if (paths.length > 1 && paths.some((path) => branchPaths.has(path))) {
                problems.push(`${id} is defined ${paths.length} times (${paths.join(', ')})`);
            }
        }
        for (const file of docs) {
            if (file.doc.featureCode.length === 0) {
                problems.push(`${file.path}: no Feature Code declared`);
            }
            for (const requirement of file.doc.requirements.filter((entry) => entry.code !== file.doc.featureCode)) {
                problems.push(`${this.at(file, requirement)} ${requirement.id} does not carry this doc's feature code ${file.doc.featureCode}`);
            }
        }
        return this.verdict(problems);
    }

    // VAL-FR-02 · RC-02 — every §1/§2 heading carries an ID; a retired ID never comes back with another requirement behind it.
    private identified(docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace): KindResult {
        const problems: Array<string> = [];
        for (const file of docs) {
            const code = file.doc.featureCode;
            for (const heading of file.doc.unidentified) {
                problems.push(`${file.path}:${heading.line} heading "${heading.text}" carries no ${code}-BR-NN / ${code}-FR-NN ID`);
            }
            const versions = workspace.versions(file.path);
            for (const requirement of file.doc.requirements) {
                let lastTitle: string | null = null;
                let retired = false;
                for (const version of versions) {
                    const found = version.requirements.find((entry) => entry.id === requirement.id);
                    if (found === undefined) {
                        retired = lastTitle !== null;
                        continue;
                    }
                    if (retired && lastTitle !== null && found.title !== lastTitle) {
                        problems.push(`${this.at(file, requirement)} ${requirement.id} was retired ("${lastTitle}") and is back as "${found.title}"`);
                        break;
                    }
                    retired = false;
                    lastTitle = found.title;
                }
            }
        }
        return this.verdict(problems);
    }

    // VAL-FR-01 · RC-03 — classification is encoded in the ID: a BR sits in §1, an FR in §2.
    private classified(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems = docs.flatMap((file) => file.doc.requirements
            .filter((requirement) => (requirement.kind === 'BR') !== (requirement.section === 1))
            .map((requirement) => `${this.at(file, requirement)} ${requirement.id} is a ${requirement.kind === 'BR' ? 'business' : 'technical'} requirement in §${requirement.section}`));
        return this.verdict(problems);
    }

    // VAL-FR-01 · RC-04 — Acceptance and Tests present and filled on every requirement.
    private acceptanceAndTests(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems = docs.flatMap((file) => file.doc.active.flatMap((requirement) => ['Acceptance', 'Tests'].flatMap((field) => {
            const value = requirement.fields.get(field);
            if (value === undefined) {
                return [`${this.at(file, requirement)} ${requirement.id}: ${field} is missing`];
            }
            return RequirementsDocument.filled(value).length === 0 ? [`${this.at(file, requirement)} ${requirement.id}: ${field} is empty`] : [];
        })));
        return this.verdict(problems);
    }

    // VAL-FR-03 · RC-09 (evidence) — every requirement's Re-validation line shows at least two passed rounds.
    private rounds(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems = docs.flatMap((file) => file.doc.active.flatMap((requirement) => {
            const passed = this.passedRounds(requirement);
            return passed >= 2 ? [] : [`${this.at(file, requirement)} ${requirement.id} has ${passed} passed round${passed === 1 ? '' : 's'}, needs 2`];
        }));
        return this.verdict(problems);
    }

    // VAL-FR-02 · RC-09 (mechanical) — rounds count only when recorded in a later change than the requirement's text.
    private roundsReset(docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace): KindResult {
        const problems: Array<string> = [];
        for (const file of docs) {
            const versions = workspace.versions(file.path);
            for (const requirement of file.doc.active.filter((entry) => this.passedRounds(entry) > 0)) {
                const bodyChanged = this.lastChange(versions, requirement.id, (found) => found.body);
                const roundsChanged = this.lastChange(versions, requirement.id, (found) => found.fields.get('Re-validation') ?? '');
                if (bodyChanged >= roundsChanged) {
                    problems.push(`${this.at(file, requirement)} ${requirement.id} changed after its last re-validation round — 0 rounds until re-validated`);
                }
            }
        }
        return this.verdict(problems);
    }

    // VAL-FR-02 · RC-10 (mechanical signal) — an Acceptance changed after Round 1 passed is flagged for judgment, never failed.
    private newScope(docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace): KindResult {
        const flagged: Array<string> = [];
        for (const file of docs) {
            const versions = workspace.versions(file.path);
            for (const requirement of file.doc.active) {
                const states = versions.map((version) => version.requirements.find((entry) => entry.id === requirement.id));
                const roundOne = states.findIndex((found) => found !== undefined && /R1\s*✅/.test(found.fields.get('Re-validation') ?? ''));
                if (roundOne === -1) {
                    continue;
                }
                const acceptances = new Set(states.slice(roundOne).filter((found) => found !== undefined).map((found) => found?.fields.get('Acceptance') ?? ''));
                if (acceptances.size > 1) {
                    flagged.push(`${this.at(file, requirement)} ${requirement.id}: Acceptance changed after Round 1 — a clarification, or new scope that needs a new requirement?`);
                }
            }
        }
        return flagged.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'NeedsConsideration', detail: this.join(flagged) };
    }

    // VAL-FR-01 · RC-11 — owner, value statement (BR), State per requirement in the ledger, Linked to, test IDs derived from the
    // requirement's ID. Invariants are left to the judgment part.
    private complete(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems: Array<string> = [];
        for (const file of docs) {
            if (file.doc.owner.length === 0) {
                problems.push(`${file.path}: owner is not named (Author / owner)`);
            }
            const stateColumn = file.doc.ledger.columns.indexOf('State');
            for (const requirement of file.doc.active) {
                const where = this.at(file, requirement);
                if (requirement.kind === 'BR' && requirement.prose.length === 0) {
                    problems.push(`${where} ${requirement.id}: no value statement`);
                }
                if (RequirementsDocument.filled(requirement.fields.get('Linked to') ?? '').length === 0) {
                    problems.push(`${where} ${requirement.id}: Linked to is missing or empty`);
                }
                for (const testId of requirement.testIds.filter((id) => !new RegExp(`^${requirement.id}-[A-Z0-9]+-TST-\\d+$`).test(id))) {
                    problems.push(`${where} ${requirement.id}: test ID ${testId} does not derive from ${requirement.id}`);
                }
                const row = file.doc.ledger.rows.find((entry) => entry.requirement === requirement.id);
                if (stateColumn === -1 || RequirementsDocument.filled(row?.cells[stateColumn] ?? '').length === 0) {
                    problems.push(`${where} ${requirement.id}: no State in the re-validation ledger`);
                }
            }
        }
        return this.verdict(problems);
    }

    // VAL-FR-03 · RC-14 — the ledger has distinct lens columns, one row per requirement, and agrees with each Re-validation line.
    private ledger(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems: Array<string> = [];
        for (const file of docs) {
            const ledger = file.doc.ledger;
            const rounds = ledger.columns.map((column, index) => ({ index, match: ROUND_COLUMN.exec(column) })).filter((entry) => entry.match !== null);
            if (rounds.length < 2) {
                problems.push(`${file.path}: the ledger needs at least two round columns (R1 <lens>, R2 <lens>)`);
            }
            const lenses = rounds.map((entry) => (entry.match?.[2] ?? '').trim());
            for (const lens of new Set(lenses)) {
                const uses = lenses.filter((candidate) => candidate === lens).length;
                if (lens.length === 0) {
                    problems.push(`${file.path}: a round column names no lens`);
                } else if (uses > 1) {
                    problems.push(`${file.path}: lens "${lens}" is used by ${uses} rounds — each round needs its own lens`);
                }
            }
            const ids = new Set(file.doc.requirements.map((requirement) => requirement.id));
            for (const row of ledger.rows.filter((entry) => !ids.has(entry.requirement))) {
                problems.push(`${file.path}:${row.line} ledger row ${row.requirement} names no requirement`);
            }
            for (const requirement of file.doc.active) {
                const row = ledger.rows.find((entry) => entry.requirement === requirement.id);
                if (row === undefined) {
                    problems.push(`${this.at(file, requirement)} ${requirement.id} has no ledger row`);
                    continue;
                }
                const inLedger = rounds.filter((entry) => (row.cells[entry.index] ?? '').includes(PASSED)).length;
                const inLine = this.passedRounds(requirement);
                if (inLedger !== inLine) {
                    problems.push(`${file.path}:${row.line} ${requirement.id}: ledger shows ${inLedger} passed round${inLedger === 1 ? '' : 's'}, the requirement shows ${inLine}`);
                }
            }
        }
        return this.verdict(problems);
    }

    // VAL-FR-03 · RC-15 — every business requirement's Predicted outcome has metric · baseline · target · window · falsifier.
    private predictedOutcome(docs: ReadonlyArray<RequirementsDocFile>): KindResult {
        const problems = docs.flatMap((file) => file.doc.active.filter((requirement) => requirement.kind === 'BR').flatMap((requirement) => {
            const value = RequirementsDocument.filled(requirement.fields.get('Predicted outcome') ?? '');
            const parts = value.split('·').map((part) => part.trim()).filter((part) => part.length > 0).length;
            return parts >= OUTCOME_PARTS ? [] : [`${this.at(file, requirement)} ${requirement.id}: Predicted outcome needs metric · baseline · target · window · falsifier (has ${parts} of ${OUTCOME_PARTS})`];
        }));
        return this.verdict(problems);
    }

    // VAL-FR-01 / VAL-FR-02 · RC-16 — decisions carry their own IDs; Linked-to decisions exist; a superseded requirement names an
    // existing successor; nothing is removed (append-only). Out-of-scope, minimum slice and dependencies are left to judgment.
    private scopeAndLifecycle(docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace): KindResult {
        const problems: Array<string> = [];
        for (const file of docs) {
            const code = file.doc.featureCode;
            const decisions = new Set(file.doc.decisionIds.filter((id): id is string => id !== null));
            file.doc.decisionIds.forEach((id, index) => {
                if (id === null || !id.startsWith(`${code}-DEC-`)) {
                    problems.push(`${file.path}: decision row ${index + 1} has no ${code}-DEC-NN ID`);
                }
            });
            const ids = new Set(file.doc.requirements.map((requirement) => requirement.id));
            for (const requirement of file.doc.requirements) {
                const where = this.at(file, requirement);
                for (const linked of [...(requirement.fields.get('Linked to') ?? '').matchAll(/[A-Z][A-Z0-9]*-DEC-\d+/g)].map((found) => found[0])) {
                    if (!decisions.has(linked)) {
                        problems.push(`${where} ${requirement.id} links ${linked}, which is not in §3`);
                    }
                }
                if (requirement.retired !== null) {
                    problems.push(...this.retirement(file, requirement, ids));
                } else if (/superseded/i.test(requirement.title) || /superseded/i.test(requirement.prose)) {
                    const successor = SUPERSEDED_BY.exec(`${requirement.title} ${requirement.prose}`)?.[1];
                    if (successor === undefined || !ids.has(successor)) {
                        problems.push(`${where} ${requirement.id} is superseded but names no successor (superseded by ${code}-…)`);
                    }
                }
            }
            const current = new Set([...ids, ...decisions]);
            const earlier = new Set(workspace.versions(file.path).flatMap((version) => [
                ...version.requirements.map((requirement) => requirement.id),
                ...version.decisionIds.filter((id): id is string => id !== null),
            ]));
            for (const removed of [...earlier].filter((id) => !current.has(id)).sort()) {
                problems.push(`${file.path}: ${removed} was removed — decisions and requirements are append-only; supersede instead`);
            }
        }
        return this.verdict(problems);
    }

    // B6 · RC-16 — a retirement says why; one that points at a successor names a requirement that exists and is in force.
    private retirement(file: RequirementsDocFile, requirement: Requirement, ids: ReadonlySet<string>): Array<string> {
        const where = this.at(file, requirement);
        const reason = RequirementsDocument.filled(requirement.retired ?? '');
        if (!RETIREMENT.test(reason)) {
            return [`${where} ${requirement.id}: Retired must say superseded by <ID>, merged into <ID>, deferred — <why> or dropped — <why>`];
        }
        const successor = SUCCESSOR.exec(reason)?.[1];
        if (successor === undefined) {
            return [];
        }
        const target = file.doc.requirements.find((entry) => entry.id === successor);
        if (!ids.has(successor) || target === undefined) {
            return [`${where} ${requirement.id} is retired into ${successor}, which is not in this document`];
        }
        return target.retired === null ? [] : [`${where} ${requirement.id} is retired into ${successor}, which is retired too`];
    }

    private passedRounds(requirement: Requirement): number {
        return [...(requirement.fields.get('Re-validation') ?? '').matchAll(/R\d+\s*✅/g)].length;
    }

    // The index of the last version where the requirement's value changed (its first appearance counts as a change); -1 if never.
    private lastChange(versions: ReadonlyArray<RequirementsDocument>, id: string, value: (found: Requirement) => string): number {
        let last = -1;
        let previous: string | null = null;
        versions.forEach((version, index) => {
            const found = version.requirements.find((entry) => entry.id === id);
            const current = found === undefined ? null : value(found);
            if (current !== null && current !== previous) {
                last = index;
            }
            previous = current;
        });
        return last;
    }

    private at(file: RequirementsDocFile, requirement: Requirement): string {
        return `${file.path}:${requirement.line}`;
    }

    private verdict(problems: ReadonlyArray<string>): KindResult {
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: this.join(problems) };
    }

    private join(problems: ReadonlyArray<string>): string {
        const shown = problems.slice(0, SHOWN).join('; ');
        return problems.length > SHOWN ? `${shown}; … and ${problems.length - SHOWN} more` : shown;
    }
}
