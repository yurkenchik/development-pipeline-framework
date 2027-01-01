import { posix } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RoomId } from '../../domain/RoomId.ts';
import type { RoomModel } from '../../domain/RoomModel.ts';
import type { DocsTree } from './docs/DocsTree.ts';
import { RequirementsDocument } from '../../domain/RequirementsDocument.ts';
import { DocsEvaluator } from './docs/DocsEvaluator.ts';
import { Markdown } from './docs/Markdown.ts';

const SHOWN = 12;
const SLOTS: ReadonlyArray<string> = ['README', 'CONTEXT', 'BUSINESS_ANALYSIS', 'REQUIREMENTS', 'ARCHITECTURE', 'DECISIONS', 'BLOCKERS', 'ROADMAP'];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UPPER = /^[A-Z0-9_-]*[A-Z][A-Z0-9_-]*$/;
const VERSIONED = /^v\d+$|(^|[-_.])(draft|old|copy|backup|bak)([-_.]|$)/i;
const DATED = /\d{4}-\d{2}-\d{2}/;
const DATED_FOLDERS: ReadonlyArray<string> = ['reviews/', 'incidents/'];
const CLAIM_FRAGMENTS: ReadonlyArray<string> = ['BUSINESS_ANALYSIS.md', 'CONTEXT.md', 'DECISIONS.md', 'AS-BUILT.md', 'system-design.md', 'core-design.md', 'happy-path.md'];
const MARK = /\b(VERIFIED|VENDOR-CLAIMED|OWNER-STATED|ASSUMED)\b/;
const BANNER_FIELDS: ReadonlyArray<string> = ['Status', 'Feature', 'Created', 'Last updated at', 'Last updated by'];
const OWN_HEADER: ReadonlyArray<string> = ['README.md', 'REQUIREMENTS.md', 'ARCHITECTURE.md'];
const CODE_CITATION = /`([\w./-]+\.(?:java|kt|ts|tsx|js|mjs|cjs|py|go|rb|cs|sql|gradle|xml|ya?ml|json|properties|sh))(?::(\d+))?`/g;
const RECONCILED = /\S+:\d+|\brun\b|standing warning/i;

// VAL-FR-04 / VAL-FR-05 — the Milestone 4 checks a script can decide (slice V2). What each leaves to judgment is named in
// milestones/04-documentation-maintenance/CONSTRAINTS.md (OP-V3).
export class DocumentationEvaluators {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            new DocsEvaluator('DM-01', 'mechanical', (workspaces, tree) => this.verdict(workspaces.flatMap((workspace) => this.readme(workspace, tree)))),
            new DocsEvaluator('DM-02', 'mechanical', (workspaces, tree) => this.verdict(workspaces.flatMap((workspace) => this.noCopies(workspace, tree)))),
            new DocsEvaluator('DM-03', 'mechanical', (workspaces, tree) => this.verdict(workspaces.flatMap((workspace) => this.appendOnly(workspace, tree)))),
            new DocsEvaluator('DM-04', 'mechanical', (workspaces, tree) => this.provenance(workspaces, tree)),
            new DocsEvaluator('DM-05', 'mechanical', (workspaces, tree, context) => this.verdict(workspaces.flatMap((workspace) => this.movedWithWork(workspace, tree, context)))),
            new DocsEvaluator('DM-06', 'evidence', (workspaces, tree, context) => this.verdict(this.reconciliation(workspaces, tree, context))),
            new DocsEvaluator('DM-07', 'mechanical', (workspaces, tree) => this.verdict([...tree.looseFiles().map((path) => `${path} is a loose file outside any workspace`),
                ...workspaces.flatMap((workspace) => this.structure(workspace, tree))])),
            new DocsEvaluator('DM-08', 'mechanical', (workspaces, tree) => this.verdict(workspaces.flatMap((workspace) => this.slotShapes(workspace, tree)))),
            new DocsEvaluator('DM-10', 'mechanical', (workspaces, tree) => this.verdict(workspaces.flatMap((workspace) => this.currency(workspace, tree)))),
        ];
    }

    // VAL-FR-04 · DM-01 (DOC-002, DOC-003) — README with a status, a ## Files map of exactly what is there, a dated ## History.
    private readme(workspace: string, tree: DocsTree): Array<string> {
        const text = tree.read(`${workspace}/README.md`);
        if (text === null) {
            return [`${workspace}: README.md missing`];
        }
        const readme = new Markdown(text);
        const problems: Array<string> = [];
        const status = readme.tables()[0]?.rows.find((row) => row.cells[0] === '**Status**')?.cells[1] ?? '';
        if (RequirementsDocument.filled(status).length === 0) {
            problems.push(`${workspace}: README.md has no Status in its header table`);
        }
        const files = readme.section('Files');
        if (files === null) {
            problems.push(`${workspace}: README.md has no ## Files`);
        } else {
            const listed = new Markdown(files.lines.map((line) => line.text).join('\n')).tables().flatMap((table) => table.rows)
                .map((row) => (row.cells[0] ?? '').replaceAll('`', '').trim()).filter((name) => name.length > 0);
            const present = tree.files(workspace);
            for (const file of present.filter((path) => !listed.some((entry) => entry === path || (entry.endsWith('/') && path.startsWith(entry))))) {
                problems.push(`${workspace}: ${file} is in the workspace but not in ## Files`);
            }
            for (const entry of listed.filter((name) => (name.endsWith('/') ? !present.some((path) => path.startsWith(name)) : !present.includes(name)))) {
                problems.push(`${workspace}: ${entry} is listed in ## Files but absent`);
            }
        }
        const history = readme.section('History');
        if (history === null || !history.lines.some((line) => /^- \d{4}-\d{2}-\d{2}/.test(line.text))) {
            problems.push(`${workspace}: ## History has no dated line`);
        }
        return problems;
    }

    // VAL-FR-04 · DM-02 (DOC-005) — no iteration folders or versioned copies; a dated name only where the date is the identity.
    private noCopies(workspace: string, tree: DocsTree): Array<string> {
        return tree.files(workspace).flatMap((path) => {
            const segments = path.split('/').map((segment) => segment.replace(/\.[^.]+$/, ''));
            if (segments.some((segment) => VERSIONED.test(segment))) {
                return [`${workspace}/${path}: an iteration folder or versioned copy — correct the document in place`];
            }
            if (DATED.test(path) && !DATED_FOLDERS.some((folder) => path.startsWith(folder))) {
                return [`${workspace}/${path}: a dated name outside reviews/ (or incidents/)`];
            }
            return [];
        });
    }

    // VAL-FR-05 · DM-03 (DOC-012) — against the base: no decided DECISIONS.md row changed or removed; no accepted ADR body changed.
    private appendOnly(workspace: string, tree: DocsTree): Array<string> {
        const problems: Array<string> = [];
        const path = `${workspace}/DECISIONS.md`;
        const before = tree.git.atMergeBase(tree.base, path);
        if (before !== null) {
            const now = this.decisionRows(tree.read(path) ?? '');
            for (const [id, row] of this.decisionRows(before)) {
                if (!now.has(id)) {
                    problems.push(`${path}: decided row ${id} was removed — the log is append-only`);
                } else if (now.get(id) !== row) {
                    problems.push(`${path}: decided row ${id} was changed — add a superseding row instead`);
                }
            }
        }
        for (const adr of tree.files(workspace).filter((file) => file.startsWith('adr/') && file !== 'adr/README.md')) {
            const adrPath = `${workspace}/${adr}`;
            const was = tree.git.atMergeBase(tree.base, adrPath);
            if (was === null || this.frontMatter(was).get('status') !== 'accepted') {
                continue;
            }
            if (this.adrBody(tree.read(adrPath) ?? '') !== this.adrBody(was)) {
                problems.push(`${adrPath}: accepted ADR body was changed — only its status may change; supersede it with a new ADR`);
            }
        }
        return problems;
    }

    // VAL-FR-04 · DM-04 (DOC-019, mechanical signal) — sections of claim-bearing fragments with no provenance mark, for judgment.
    private provenance(workspaces: ReadonlyArray<string>, tree: DocsTree): KindResult {
        const flagged: Array<string> = [];
        for (const workspace of workspaces) {
            const fragments = tree.files(workspace).filter((file) => CLAIM_FRAGMENTS.includes(file) || (file.startsWith('adr/') && file.endsWith('.md') && file !== 'adr/README.md'));
            for (const file of fragments) {
                const markdown = new Markdown(tree.read(`${workspace}/${file}`) ?? '');
                const headers = new Set(markdown.tables().map((table) => table.line));
                for (const section of markdown.sections()) {
                    const content = section.lines.filter((line) => this.isClaimLine(line.text) && !headers.has(line.line));
                    if (content.length > 0 && !content.some((line) => MARK.test(line.text))) {
                        flagged.push(`${workspace}/${file}:${section.line} "${section.title.length === 0 ? '(top)' : section.title}" has no provenance mark`);
                    }
                }
            }
        }
        return flagged.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'NeedsConsideration', detail: `${this.join(flagged)} — judge which hold non-obvious claims`, forJudgment: true };
    }

    // VAL-FR-05 · DM-05 (DOC-025) — every fragment due for the room was created or changed since it opened; on the full run, every
    // fragment due on the ladder exists. The change-set declaration half is CI's (G7).
    private movedWithWork(workspace: string, tree: DocsTree, context: EvaluationContext): Array<string> {
        const room = context.run.room;
        const opened = context.run.roomEnteredAt;
        const problems = this.model.dueFragments(room).flatMap((entry) => {
            const alternatives = entry.split('|');
            const label = `${workspace}/${alternatives.join(' or ')}`;
            if (!alternatives.some((alternative) => this.present(workspace, alternative, tree))) {
                return [`${label} is due in ${this.model.title(room)} but missing`];
            }
            if (!alternatives.some((alternative) => this.changedSince(workspace, alternative, tree, opened))) {
                return [`${label} is due in ${this.model.title(room)} but unchanged since the room opened (${opened.slice(0, 10)})`];
            }
            return [];
        });
        if (context.full) {
            for (const earlier of context.run.ladder.filter((step: RoomId) => step !== room && !this.model.isPass(step))) {
                for (const entry of this.model.dueFragments(earlier)) {
                    const alternatives = entry.split('|');
                    if (!alternatives.some((alternative) => this.present(workspace, alternative, tree))) {
                        problems.push(`${workspace}/${alternatives.join(' or ')} (due in ${this.model.title(earlier)}) is missing`);
                    }
                }
            }
        }
        return problems;
    }

    // VAL-FR-05 · DM-06 (DOC-032, evidence) — reconciliation.md lists every AS-BUILT behaviour and every requirement, each with
    // code (file:line), a run, or a standing warning. Whether the code really agrees is the judgment part. A finished run is asked
    // about the documents as they were at its last commit: a later claim is the later branch's to reconcile (B16).
    private reconciliation(workspaces: ReadonlyArray<string>, tree: DocsTree, context: EvaluationContext): Array<string> {
        const stage = this.model.stageOfMilestone(this.model.passGate('documentation').milestone);
        const path = `.pipeline/evidence/${context.branchSlug}/${stage}/reconciliation.md`;
        const text = tree.read(path);
        if (text === null) {
            return [`${path} missing`];
        }
        const rows = new Map(new Markdown(text).tables().flatMap((table) => table.rows)
            .map((row) => [this.claimKey(row.cells[0] ?? ''), row.cells.slice(1).join(' ')] as [string, string]));
        const problems: Array<string> = [];
        for (const workspace of workspaces) {
            const seen = (fragment: string): string => tree.git.asSeenBy(tree.base, `${workspace}/${fragment}`) ?? '';
            const behaviours = new Markdown(seen('AS-BUILT.md')).tables()[0]?.rows.map((row) => row.cells[0] ?? '') ?? [];
            const requirements = RequirementsDocument.parse(seen('REQUIREMENTS.md')).active.map((requirement) => requirement.id);
            for (const claim of [...behaviours.map((behaviour) => ({ key: behaviour, shown: `"${behaviour}"` })), ...requirements.map((id) => ({ key: id, shown: id }))]) {
                const evidence = rows.get(this.claimKey(claim.key));
                if (evidence === undefined) {
                    problems.push(`${path}: ${claim.shown} is not reconciled`);
                } else if (!RECONCILED.test(evidence)) {
                    problems.push(`${path}: ${claim.shown} has no evidence (file:line, a run, or a standing warning)`);
                }
            }
        }
        return problems;
    }

    // B17 — a claim is matched by its words, in both files alike: backticks, case and outer spaces don't count.
    private claimKey(cell: string): string {
        return cell.replaceAll('`', '').trim().toLowerCase();
    }

    // VAL-FR-04 · DM-07 (DOC-004, DOC-007) — UPPER-CASE only for the fixed slots, kebab-case otherwise; a metadata header on
    // every fragment that has the banner template. DOC-006 (loose files) is checked across the docs home.
    private structure(workspace: string, tree: DocsTree): Array<string> {
        const problems: Array<string> = [];
        for (const file of tree.files(workspace)) {
            const segments = file.split('/');
            segments.forEach((segment, index) => {
                const last = index === segments.length - 1;
                const stem = last ? segment.replace(/\.[^.]+$/, '') : segment;
                if (last && UPPER.test(stem)) {
                    if (!SLOTS.includes(stem) && !stem.startsWith('AS-BUILT')) {
                        problems.push(`${workspace}/${file}: ${segment} is not one of the UPPER-CASE slots`);
                    }
                } else if (!KEBAB.test(stem)) {
                    problems.push(`${workspace}/${file}: ${segment} is not kebab-case`);
                }
            });
            const exempt = OWN_HEADER.includes(posix.basename(file)) || file.startsWith('adr/') || file.startsWith('reviews/');
            if (file.endsWith('.md') && !exempt) {
                const markdown = new Markdown(tree.read(`${workspace}/${file}`) ?? '');
                const missing = BANNER_FIELDS.filter((field) => RequirementsDocument.filled(markdown.field(field, 4) ?? '').length === 0);
                if (missing.length > 0) {
                    problems.push(`${workspace}/${file}: metadata header lacks ${missing.join(', ')}`);
                }
            }
        }
        return problems;
    }

    // VAL-FR-04 · DM-08 (DOC-010, DOC-013, DOC-014, DOC-016) — business analysis, ADRs, blockers and reviews keep their shape.
    private slotShapes(workspace: string, tree: DocsTree): Array<string> {
        const problems: Array<string> = [];
        const files = tree.files(workspace);
        const analysis = tree.read(`${workspace}/BUSINESS_ANALYSIS.md`);
        if (analysis !== null) {
            problems.push(...this.analysisShape(`${workspace}/BUSINESS_ANALYSIS.md`, new Markdown(analysis)));
        }
        const blockers = tree.read(`${workspace}/BLOCKERS.md`);
        if (blockers !== null) {
            problems.push(...this.blockersShape(`${workspace}/BLOCKERS.md`, new Markdown(blockers)));
        }
        const adrIndex = tree.read(`${workspace}/adr/README.md`) ?? '';
        for (const adr of files.filter((file) => file.startsWith('adr/') && file !== 'adr/README.md')) {
            const path = `${workspace}/${adr}`;
            if (!/^adr\/\d{4}-[a-z0-9-]+\.md$/.test(adr)) {
                problems.push(`${path}: not named adr/NNNN-<kebab-title>.md`);
            }
            const front = this.frontMatter(tree.read(path) ?? '');
            for (const key of ['status', 'date']) {
                if ((front.get(key) ?? '').length === 0) {
                    problems.push(`${path}: front matter has no ${key}`);
                }
            }
            if (!adrIndex.includes(posix.basename(adr))) {
                problems.push(`${path} is not listed in adr/README.md`);
            }
        }
        for (const review of files.filter((file) => file.startsWith('reviews/'))) {
            const path = `${workspace}/${review}`;
            if (!/^reviews\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(review)) {
                problems.push(`${path}: not named reviews/YYYY-MM-DD-<topic>.md`);
            }
            const lines = (tree.read(path) ?? '').split('\n');
            const starts = lines.flatMap((line, index) => (/^### F-\d+/.test(line) ? [index] : []));
            starts.forEach((start, position) => {
                const block = lines.slice(start, starts[position + 1] ?? lines.length).join('\n');
                const id = /F-\d+/.exec(lines[start] ?? '')?.[0] ?? 'F-?';
                for (const field of ['Evidence', 'Consequence', 'Fix direction'].filter((name) => !block.includes(`**${name}:**`))) {
                    problems.push(`${path} ${id}: no ${field}`);
                }
            });
            if (new Set(tree.git.versions(path)).size > 1) {
                problems.push(`${path} was edited after it was written — reviews are frozen; track resolution elsewhere`);
            }
        }
        return problems;
    }

    // VAL-FR-05 · DM-10 (DOC-027, DOC-028, DOC-030) — a History line per change, current dates, code citations that resolve.
    private currency(workspace: string, tree: DocsTree): Array<string> {
        const problems: Array<string> = [];
        const changed = tree.git.changedSince(tree.base);
        const readmePath = `${workspace}/README.md`;
        const readmeNow = tree.read(readmePath) ?? '';
        if (changed !== null && [...changed].some((path) => path.startsWith(`${workspace}/`) && path !== readmePath)) {
            const before = tree.git.atMergeBase(tree.base, readmePath);
            if (before !== null && this.historyLines(readmeNow) <= this.historyLines(before)) {
                problems.push(`${workspace}: fragments changed on this branch but README ## History has no new line`);
            }
        }
        const readmeDate = this.readmeDate(readmeNow);
        for (const file of tree.files(workspace).filter((name) => name.endsWith('.md') && name !== 'README.md')) {
            const path = `${workspace}/${file}`;
            const text = tree.read(path) ?? '';
            const date = this.lastUpdated(text);
            if (changed?.has(path) === true) {
                const before = tree.git.atMergeBase(tree.base, path);
                if (before !== null && date !== null && this.lastUpdated(before) === date) {
                    problems.push(`${path} changed on this branch but its Last updated at is still ${date}`);
                }
            }
            if (readmeDate !== null && date !== null && date > readmeDate) {
                problems.push(`${readmePath} Last updated at ${readmeDate} is older than ${file} (${date})`);
            }
            for (const match of text.matchAll(CODE_CITATION)) {
                const cited = match[1] as string;
                const line = match[2] === undefined ? null : Number(match[2]);
                const source = tree.read(cited);
                if (source === null) {
                    problems.push(`${path} cites ${cited}, which does not exist`);
                } else if (line !== null) {
                    const length = source.replace(/\n$/, '').split('\n').length;
                    if (line > length) {
                        problems.push(`${path} cites ${cited}:${line}, past the end of the file (${length} lines)`);
                    }
                }
            }
        }
        return problems;
    }

    private analysisShape(path: string, analysis: Markdown): Array<string> {
        const problems: Array<string> = [];
        for (const number of [1, 2, 3, 4, 5, 6].filter((n) => analysis.section(`${n}.`) === null)) {
            problems.push(`${path}: §${number} missing (actors, use cases, Given/When/Then, rules, NFRs, scope)`);
        }
        const useCases = new Markdown((analysis.section('2.')?.lines ?? []).map((line) => line.text).join('\n')).tables()[0]?.rows
            .map((row) => row.cells[0] ?? '').filter((id) => /^UC-\d+$/.test(id)) ?? [];
        const criteria = (analysis.section('3.')?.lines ?? []).map((line) => line.text);
        for (const useCase of useCases) {
            const start = criteria.findIndex((line) => line.startsWith(`### ${useCase}`));
            const end = criteria.findIndex((line, index) => index > start && line.startsWith('### '));
            const block = start === -1 ? '' : criteria.slice(start, end === -1 ? criteria.length : end).join('\n');
            if (!(/Given/.test(block) && /When/.test(block) && /Then/.test(block))) {
                problems.push(`${path}: ${useCase} has no Given / When / Then in §3`);
            }
        }
        const scope = (analysis.section('6.')?.lines ?? []).map((line) => line.text);
        for (const label of ['In scope', 'Out of scope']) {
            const line = scope.find((entry) => entry.includes(`**${label}:**`));
            if (line === undefined || RequirementsDocument.filled(line.split(`**${label}:**`)[1] ?? '').length === 0) {
                problems.push(`${path}: §6 states no ${label}`);
            }
        }
        return problems;
    }

    private blockersShape(path: string, blockers: Markdown): Array<string> {
        const problems: Array<string> = [];
        for (const table of blockers.tables()) {
            const owner = table.columns.indexOf('Owner');
            const status = table.columns.indexOf('Status');
            const mitigation = table.columns.findIndex((column) => /Mitigation|Recommendation/.test(column));
            for (const row of table.rows) {
                const id = row.cells[0] ?? '';
                if (!/-(BTL|Q)-\d+$/.test(id)) {
                    problems.push(`${path}:${row.line}: entry has no ID`);
                    continue;
                }
                const at = `${path}:${row.line} ${id}`;
                if (owner !== -1 && RequirementsDocument.filled(row.cells[owner] ?? '').length === 0) {
                    problems.push(`${at}: no Owner`);
                }
                if (status !== -1 && RequirementsDocument.filled(row.cells[status] ?? '').length === 0) {
                    problems.push(`${at}: no Status`);
                }
                const next = RequirementsDocument.filled(row.cells[mitigation] ?? '');
                if (mitigation !== -1 && next.length === 0) {
                    problems.push(`${at}: no mitigation / next step, and not PARKED`);
                } else if (/^PARKED/i.test(next) && !/\b(until|when|trigger)\b/i.test(next)) {
                    problems.push(`${at}: PARKED needs its trigger (PARKED until …)`);
                }
            }
        }
        return problems;
    }

    private present(workspace: string, entry: string, tree: DocsTree): boolean {
        return entry.endsWith('/') ? tree.files(workspace).some((file) => file.startsWith(entry)) : tree.exists(`${workspace}/${entry}`);
    }

    private changedSince(workspace: string, entry: string, tree: DocsTree, opened: string): boolean {
        const paths = entry.endsWith('/') ? tree.files(workspace).filter((file) => file.startsWith(entry)).map((file) => `${workspace}/${file}`) : [`${workspace}/${entry}`];
        return paths.some((path) => {
            if (!tree.exists(path)) {
                return false;
            }
            if (tree.git.isDirty(path)) {
                return true;
            }
            // git records commit times to the second; the room's opening time has milliseconds.
            const committed = tree.git.lastCommitTime(path);
            return committed !== null && committed.slice(0, 19) >= opened.slice(0, 19);
        });
    }

    private decisionRows(text: string): Map<string, string> {
        return new Map(new Markdown(text).tables().flatMap((table) => table.rows)
            .filter((row) => /-DEC-\d+$/.test((row.cells[0] ?? '').replaceAll('`', '')))
            .map((row) => [(row.cells[0] ?? '').replaceAll('`', ''), row.cells.join(' | ')] as [string, string]));
    }

    private frontMatter(text: string): Map<string, string> {
        const match = /^---\n([\s\S]*?)\n---/.exec(text);
        const entries = (match?.[1] ?? '').split('\n').map((line) => /^([a-z-]+):\s*(.*)$/.exec(line.trim())).filter((found) => found !== null);
        return new Map(entries.map((found) => [found?.[1] ?? '', RequirementsDocument.filled(found?.[2] ?? '')] as [string, string]));
    }

    private adrBody(text: string): string {
        return text.replace(/^---\n[\s\S]*?\n---/, '').trim();
    }

    private isClaimLine(text: string): boolean {
        const trimmed = text.trim();
        return trimmed.length > 0 && !trimmed.startsWith('#') && !trimmed.startsWith('>') && !trimmed.startsWith('<!--') && trimmed !== '---'
            && !/^\|[\s|:-]+\|$/.test(trimmed);
    }

    private historyLines(readme: string): number {
        return (new Markdown(readme).section('History')?.lines ?? []).filter((line) => /^- \d{4}-\d{2}-\d{2}/.test(line.text)).length;
    }

    private readmeDate(readme: string): string | null {
        const cell = new Markdown(readme).tables()[0]?.rows.find((row) => row.cells[0] === '**Last updated at**')?.cells[1] ?? '';
        return DATED.exec(cell)?.[0] ?? null;
    }

    private lastUpdated(text: string): string | null {
        return DATED.exec(new Markdown(text).field('Last updated at', 8) ?? '')?.[0] ?? null;
    }

    private verdict(problems: ReadonlyArray<string>): KindResult {
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: this.join(problems) };
    }

    private join(problems: ReadonlyArray<string>): string {
        const shown = problems.slice(0, SHOWN).join('; ');
        return problems.length > SHOWN ? `${shown}; … and ${problems.length - SHOWN} more` : shown;
    }
}
