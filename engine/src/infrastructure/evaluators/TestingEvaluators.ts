import { execFileSync } from 'node:child_process';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { CommandResult } from '../../domain/CommandResult.ts';
import type { CoverageSet } from '../../domain/CoverageSet.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RunRecord } from '../../domain/RunRecord.ts';
import { CoverageSets } from '../../domain/CoverageSets.ts';
import { HOST_TOOL_CONSTRAINTS } from '../../domain/HostToolConstraints.ts';
import { RequirementsDocument } from '../../domain/RequirementsDocument.ts';
import { FileRunRecordStore } from '../FileRunRecordStore.ts';
import { GitFileHistory } from '../GitFileHistory.ts';
import { TraceScanner } from '../TraceScanner.ts';
import { HostToolEvaluator } from './HostToolEvaluator.ts';
import { Markdown } from './docs/Markdown.ts';
import { RequirementsWorkspace } from './RequirementsWorkspace.ts';

const SHOWN = 12;
const BAR = 0.95;
const TRACKED = /DEBT-\d+/;
const MARKERS: ReadonlyArray<{ readonly pattern: RegExp; readonly label: string }> = [
    { pattern: /\.only\s*\(/, label: '.only(' },
    { pattern: /\.skip\s*\(/, label: '.skip(' },
    { pattern: /\b(xit|xdescribe|xtest)\s*\(/, label: 'an x-disabled test' },
    { pattern: /\b(fit|fdescribe)\s*\(/, label: 'a focused test' },
    { pattern: /@Disabled\b|@Ignore\b/, label: '@Disabled' },
    { pattern: /\bskip\s*:\s*true\b/, label: 'skip: true' },
];
const COMMENTED_TEST = /^\s*(\/\/|#)\s*((it|test|describe)\s*\(|@Test\b)/;

// One check's view of the host: the trace, the requirements in scope (added or reworded on the branch, plus the run's slices, B11), run records, git.
interface TestingView {
    readonly context: EvaluationContext;
    readonly trace: TraceScanner;
    readonly inScope: ReadonlyArray<string>;
    readonly exceptions: ReadonlySet<string>;
    readonly workspace: RequirementsWorkspace;
    readonly git: GitFileHistory;
    readonly base: string;
    readonly records: ReadonlyArray<RunRecord>;
}

// VAL-FR-08..11 — the Milestone 5 checks a script can decide (slice V4): traceability, suite integrity, testing evidence, and
// the host's own tools (OP-V1). What each leaves to judgment is named in milestones/05-testing/CONSTRAINTS.md (OP-V3).
export class TestingEvaluators {
    private readonly runs = new Map<string, CommandResult>();

    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            this.check('TS-01', 'mechanical', (view) => this.wrappersFirst(view)),
            this.check('TS-04', 'mechanical', (view) => this.coverageKept(view)),
            this.check('TS-04', 'evidence', (view) => this.alignmentRuns(view)),
            this.check('TS-05', 'mechanical', (view) => this.markers(view)),
            this.check('TS-07', 'mechanical', (view) => this.forwardTrace(view)),
            { constraintId: 'TS-08', kind: 'mechanical' as CheckKind, evaluate: (context: EvaluationContext): KindResult => this.orphans(this.view(context)) },
            this.check('TS-09', 'mechanical', (view) => this.upstreamFirst(view)),
            this.check('TS-10', 'mechanical', (view) => this.completeness(view)),
            this.check('TS-11', 'evidence', (view) => this.debt(view)),
            this.check('TS-19', 'mechanical', (view) => view.trace.nonCanonical().map((hit) => `${hit.path}:${hit.line} writes ${hit.text}; the canonical ID is ${hit.canonical}`)),
            this.check('TS-20', 'evidence', (view) => this.coverageMap(view)),
            this.check('TS-21', 'evidence', (view) => this.slices(view)),
            this.check('TS-22', 'evidence', (view) => this.alignmentsClosed(view)),
            ...HOST_TOOL_CONSTRAINTS.filter((entry) => entry.id.startsWith('TS-')).map((entry) => new HostToolEvaluator(entry.id, this.runs)),
        ];
    }

    // VAL-FR-08 · TS-01 — every requirement in scope has a wrapper quoting a derived test ID, and no production file annotates it
    // in a commit before (or the same as) the commit that introduced its first wrapper.
    private wrappersFirst(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        const order = this.commitOrder(view.context.hostRoot);
        const tests = view.trace.testHits().filter((hit) => hit.testId !== null);
        const code = view.trace.codeHits();
        for (const id of view.inScope) {
            const wrappers = tests.filter((hit) => hit.id === id);
            if (wrappers.length === 0) {
                problems.push(`${id} has no wrapper quoting a derived test ID (${id}-<LEVEL>-TST-NN)`);
                continue;
            }
            const firstTest = Math.min(...wrappers.map((hit) => this.introducedAt(view.context.hostRoot, hit.path, hit.testId ?? id, order)));
            for (const path of new Set(code.filter((hit) => hit.id === id).map((hit) => hit.path))) {
                const firstCode = this.introducedAt(view.context.hostRoot, path, id, order);
                if (Number.isFinite(firstCode) && firstCode <= firstTest) {
                    problems.push(`${id}: ${path} annotates it in a commit before its first wrapper`);
                }
            }
        }
        return problems;
    }

    // VAL-FR-09 · TS-04 (mechanical) — no alignment pass loses a wrapper or a requirement's last wrapper while the requirement is live.
    private coverageKept(view: TestingView): Array<string> {
        const current = CoverageSets.of(view.trace.coverage());
        return view.context.run.alignments.flatMap((pass, index) => {
            const after: CoverageSet = pass.after ?? current;
            const problems: Array<string> = [];
            for (const wrapper of pass.before.wrappers.filter((entry) => !after.wrappers.includes(entry))) {
                const requirement = /^(.+?-(?:BR|FR)-\d+)-/.exec(wrapper)?.[1] ?? '';
                if (view.trace.defined.has(requirement)) {
                    problems.push(`alignment ${index + 1} dropped wrapper ${wrapper} while ${requirement} is live — re-point it, never delete it`);
                }
            }
            for (const requirement of pass.before.requirements.filter((entry) => !after.requirements.includes(entry) && view.trace.defined.has(entry))) {
                problems.push(`alignment ${index + 1} left ${requirement} with no wrapper`);
            }
            return problems;
        });
    }

    // VAL-FR-09 · TS-04 (evidence) — each alignment pass started from, and ended on, a recorded passing full run.
    private alignmentRuns(view: TestingView): Array<string> {
        if (view.context.ci === true) {
            return []; // CI-FR-15 — run records are local; CI-FR-07 runs the full suite on every commit.
        }
        const green = new Set(view.records.filter((record) => record.kind === 'full' && record.passed).map((record) => record.id));
        return view.context.run.alignments.flatMap((pass, index) => [
            ...(pass.fromRunId === null ? [`alignment ${index + 1} did not start from a recorded green run`]
                : green.has(pass.fromRunId) ? [] : [`alignment ${index + 1} started from ${pass.fromRunId}, which is not a recorded passing full run`]),
            ...(pass.endRunId !== null && !green.has(pass.endRunId) ? [`alignment ${index + 1} ended on ${pass.endRunId}, which is not a recorded passing full run`] : []),
        ]);
    }

    // VAL-FR-09 · TS-05 — no skip / focus / disabled markers or commented-out tests without a tracked reason (DEBT-NN on the line
    // or a comment line right above), and the last captured full-suite run passed. CI re-runs it on every committed state (G7).
    private markers(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        for (const path of view.trace.files(view.context.profile?.testGlobs ?? [])) {
            const lines = view.trace.read(path);
            lines.forEach((text, index) => {
                const above = lines[index - 1] ?? '';
                if (TRACKED.test(text) || (/^\s*(\/\/|#|\/?\*)/.test(above) && TRACKED.test(above))) {
                    return;
                }
                const marker = MARKERS.find((entry) => entry.pattern.test(text));
                if (marker !== undefined) {
                    problems.push(`${path}:${index + 1} ${marker.label} without a tracked reason (DEBT-NN)`);
                } else if (COMMENTED_TEST.test(text)) {
                    problems.push(`${path}:${index + 1} a commented-out test — delete it or track it (DEBT-NN)`);
                }
            });
        }
        const lastFull = view.records.filter((record) => record.kind === 'full').pop();
        if (lastFull !== undefined && !lastFull.passed) {
            problems.push(`the last full-suite run ${lastFull.id} failed`);
        }
        return problems;
    }

    // VAL-FR-08 · TS-07 — each requirement in scope → a test → an annotated code site, except §6's named exceptions.
    private forwardTrace(view: TestingView): Array<string> {
        const coverage = new Map(view.trace.coverage().requirements.map((requirement) => [requirement.id, requirement]));
        return view.inScope.filter((id) => !view.exceptions.has(id)).flatMap((id) => [
            ...((coverage.get(id)?.tests.length ?? 0) === 0 ? [`${id} → no test quoting a derived test ID`] : []),
            ...((coverage.get(id)?.code.length ?? 0) === 0 ? [`${id} → no annotated code site in the production paths`] : []),
        ]);
    }

    // VAL-FR-08 · TS-08 — an ID annotated in tests or code that no requirements doc defines fails; a requirement edited on the
    // branch with no test or code change is flagged for judgment (a wording fix, or a change still to propagate).
    private orphans(view: TestingView): KindResult {
        const hits = [...view.trace.testHits(), ...view.trace.codeHits()];
        const orphans = view.trace.coverage().orphans.map((id) => {
            const at = hits.find((hit) => hit.id === id);
            return `${id} is annotated in ${at?.path ?? '?'}:${at?.line ?? '?'} but defined in no requirements doc`;
        });
        if (orphans.length > 0) {
            return this.verdict(orphans);
        }
        const changed = view.git.changedSince(view.base) ?? new Set<string>();
        const flagged: Array<string> = [];
        for (const file of view.workspace.branch()) {
            const before = view.git.atMergeBase(view.base, file.path);
            if (before === null) {
                continue;
            }
            const was = new Map(RequirementsDocument.parse(before).requirements.map((requirement) => [requirement.id, requirement.body]));
            for (const requirement of file.doc.requirements) {
                const previous = was.get(requirement.id);
                const propagated = hits.some((hit) => hit.id === requirement.id && changed.has(hit.path));
                if (previous !== undefined && previous !== requirement.body && !propagated) {
                    flagged.push(`${requirement.id} changed on this branch with no test or code change — a wording fix, or a change still to propagate?`);
                }
            }
        }
        return flagged.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'NeedsConsideration', detail: this.join(flagged) };
    }

    // VAL-FR-09 · TS-09 — Requirements passed before the first production change on the branch; no room was left on a failed gate.
    private upstreamFirst(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        const run = view.context.run;
        const first = this.firstProductionChange(view);
        if (first !== null && run.ladder.includes('requirements')) {
            const passed = run.gates.filter((gate) => gate.room === 'requirements' && gate.kind === 'gate' && gate.verdict === 'GatePassed').map((gate) => gate.at).sort()[0];
            if (passed === undefined || passed > first) {
                problems.push(`the first production change (${first}) came before ValidationRun::RequirementsCompliance passed (${passed ?? 'never'})`);
            }
        }
        for (const entry of run.history.filter((line) => line.event === 'advance')) {
            const left = run.gates.filter((gate) => gate.kind === 'gate' && gate.at <= entry.at).pop();
            if (left !== undefined && left.verdict !== 'GatePassed') {
                const entered = entry.detail.replace(/^entered /, '').replace(/ \(.*\)$/, '');
                problems.push(`advanced into ${entered} after ${left.room.charAt(0).toUpperCase()}${left.room.slice(1)}'s last gate was ${left.verdict}`);
            }
        }
        return problems;
    }

    // VAL-FR-08 · TS-10 — requirement → test, requirement → implementation, test → requirement, each ≥ 95% (named exceptions count
    // as misses, so they can never exceed 5%).
    private completeness(view: TestingView): Array<string> {
        const coverage = new Map(view.trace.coverage().requirements.map((requirement) => [requirement.id, requirement]));
        const tests = [...new Set(view.trace.testHits().filter((hit) => hit.testId !== null).map((hit) => `${hit.testId}|${hit.id}`))];
        const axes: Array<[string, number, number]> = [
            ['requirement → test', view.inScope.filter((id) => (coverage.get(id)?.tests.length ?? 0) > 0).length, view.inScope.length],
            ['requirement → implementation', view.inScope.filter((id) => (coverage.get(id)?.code.length ?? 0) > 0).length, view.inScope.length],
            ['test → requirement', tests.filter((entry) => view.trace.defined.has(entry.split('|')[1] ?? '')).length, tests.length],
        ];
        return axes.filter(([, hit, total]) => total > 0 && hit / total < BAR)
            .map(([axis, hit, total]) => `${axis} ${Math.round((hit / total) * 100)}% (${hit} of ${total}) < 95%`);
    }

    // VAL-FR-11 · TS-11 — every debt item resolved or owned with a due date; every TODO / FIXME the branch adds cites one.
    private debt(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        const path = `.pipeline/evidence/${view.context.branchSlug}/testing/debt.md`;
        const items = new Set<string>();
        for (const table of new Markdown(view.trace.read(path).join('\n')).tables()) {
            const owner = table.columns.indexOf('Owner');
            const due = table.columns.indexOf('Due');
            const status = table.columns.indexOf('Status');
            for (const row of table.rows) {
                const id = (row.cells[0] ?? '').replaceAll('`', '');
                if (!/^DEBT-\d+$/.test(id)) {
                    continue;
                }
                items.add(id);
                const resolved = /resolved|done|closed/i.test(row.cells[status] ?? '');
                const owned = RequirementsDocument.filled(row.cells[owner] ?? '').length > 0 && /\d{4}-\d{2}-\d{2}/.test(row.cells[due] ?? '');
                if (!resolved && !owned) {
                    problems.push(`${path}: ${id} is neither resolved nor owned with a due date`);
                }
            }
        }
        const changed = view.git.changedSince(view.base) ?? new Set<string>();
        const profile = view.context.profile;
        for (const file of view.trace.files([...(profile?.testGlobs ?? []), ...(profile?.productionGlobs ?? [])]).filter((entry) => changed.has(entry))) {
            const before = new Set((view.git.atMergeBase(view.base, file) ?? '').split('\n'));
            view.trace.read(file).forEach((text, index) => {
                if (!/\b(TODO|FIXME)\b/.test(text) || before.has(text)) {
                    return;
                }
                const cited = TRACKED.exec(text)?.[0];
                const marker = /\bFIXME\b/.test(text) ? 'FIXME' : 'TODO';
                if (cited === undefined) {
                    problems.push(`${file}:${index + 1} ${marker} cites no debt item (DEBT-NN)`);
                } else if (!items.has(cited)) {
                    problems.push(`${file}:${index + 1} ${marker} cites ${cited}, which is not in ${path}`);
                }
            });
        }
        return problems;
    }

    // VAL-FR-11 · TS-20 — the engine's coverage map exists, is no older than the last run, lists every requirement in scope; each
    // branch requirements doc records its production-ready verdict (§6).
    private coverageMap(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        const path = `.pipeline/evidence/${view.context.branchSlug}/testing/coverage-map.json`;
        const text = view.trace.read(path).join('\n');
        if (text.trim().length === 0) {
            problems.push(`${path} missing — run 'pipeline test'`);
        } else {
            const map = JSON.parse(text) as { computedAt: string; requirements: Array<{ id: string }> };
            const last = view.records[view.records.length - 1];
            if (last !== undefined && map.computedAt < last.at) {
                problems.push(`${path} predates ${last.id} — run 'pipeline test'`);
            }
            const listed = new Set(map.requirements.map((requirement) => requirement.id));
            for (const id of view.inScope.filter((entry) => !listed.has(entry))) {
                problems.push(`${path} does not list ${id}`);
            }
        }
        for (const file of view.workspace.branch()) {
            const verdict = new Markdown(view.trace.read(file.path).join('\n')).field('Verdict');
            if (RequirementsDocument.filled(verdict ?? '').length === 0) {
                problems.push(`${file.path} §6 records no production-ready verdict`);
            }
        }
        return problems;
    }

    // VAL-FR-11 · TS-21 — every slice is a defined requirement (vertical, one per cycle); a finished slice's red run is a failing
    // run captured before its passing green run.
    private slices(view: TestingView): Array<string> {
        const problems: Array<string> = [];
        const order = view.records.map((record) => record.id);
        const byId = new Map(view.records.map((record) => [record.id, record]));
        for (const slice of view.context.run.slices) {
            if (!view.trace.defined.has(slice.id)) {
                problems.push(`slice ${slice.id} is not a requirement in any requirements doc`);
                continue;
            }
            if (view.context.ci === true || slice.doneAt === null || slice.reproImpossible || slice.redRunId === null || slice.greenRunId === null) {
                continue;
            }
            const red = byId.get(slice.redRunId);
            const green = byId.get(slice.greenRunId);
            if (red === undefined || green === undefined || red.passed || !green.passed || order.indexOf(red.id) > order.indexOf(green.id)) {
                problems.push(`slice ${slice.id}: red run ${slice.redRunId} is not a failing run before green run ${slice.greenRunId}`);
            }
        }
        return problems;
    }

    // VAL-FR-11 · TS-22 — the alignment pass stays outside the loop: none open at the gate, and each closed one recorded its end.
    private alignmentsClosed(view: TestingView): Array<string> {
        return view.context.run.alignments.flatMap((pass, index) => {
            if (pass.endedAt === null) {
                return [`alignment ${index + 1} is still open — end it on a green full run before the gate`];
            }
            return pass.endRunId === null || pass.after === null ? [`alignment ${index + 1} recorded no end run or coverage set`] : [];
        });
    }

    private check(constraintId: string, kind: CheckKind, check: (view: TestingView) => Array<string>): CheckEvaluator {
        return { constraintId, kind, evaluate: (context: EvaluationContext): KindResult => this.verdict(check(this.view(context))) };
    }

    private view(context: EvaluationContext): TestingView {
        const profile = context.profile;
        const base = scopeOf(context);
        const trace = profile === null ? new TraceScanner(context.hostRoot, { docsHome: context.docsHome, testGlobs: [], productionGlobs: [] } as never) : new TraceScanner(context.hostRoot, profile);
        const workspace = new RequirementsWorkspace(context.hostRoot, context.docsHome ?? 'docs', base);
        const branchDocs = workspace.branch();
        const inScope = [...new Set([
            ...workspace.changedRequirements(),
            ...context.run.slices.map((slice) => slice.id).filter((id) => trace.defined.has(id)),
        ])].sort();
        const exceptions = new Set(branchDocs.flatMap((file) => {
            const line = trace.read(file.path).find((text) => text.includes('**Named exceptions'));
            return line === undefined ? [] : [...line.matchAll(/[A-Z][A-Z0-9]*-(?:BR|FR)-\d+/g)].map((match) => match[0]);
        }));
        const records = context.ci === true ? [] : new FileRunRecordStore(context.hostRoot).list(context.branchSlug);
        return { context, trace, inScope, exceptions, workspace, git: new GitFileHistory(context.hostRoot), base, records };
    }

    private firstProductionChange(view: TestingView): string | null {
        const files = view.trace.files(view.context.profile?.productionGlobs ?? []);
        if (files.length === 0) {
            return null;
        }
        const changed = view.git.changedSince(view.base);
        const touched = files.filter((path) => changed === null || changed.has(path));
        if (touched.length === 0) {
            return null;
        }
        const times = touched.map((path) => view.git.firstCommitTimeSince(view.base, path)).filter((time): time is string => time !== null).sort();
        return times[0] ?? new Date().toISOString();
    }

    private commitOrder(root: string): Map<string, number> {
        try {
            const shas = execFileSync('git', ['rev-list', '--reverse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((sha) => sha.length > 0);
            return new Map(shas.map((sha, index) => [sha, index]));
        } catch {
            return new Map();
        }
    }

    // The order index of the commit that first put `needle` into `path`; Infinity when only the working tree has it.
    private introducedAt(root: string, path: string, needle: string, order: Map<string, number>): number {
        try {
            const sha = execFileSync('git', ['log', '--reverse', '--format=%H', '-S', needle, '--', path], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')[0] ?? '';
            return order.get(sha) ?? Number.POSITIVE_INFINITY;
        } catch {
            return Number.POSITIVE_INFINITY;
        }
    }

    private verdict(problems: ReadonlyArray<string>): KindResult {
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: this.join(problems) };
    }

    private join(problems: ReadonlyArray<string>): string {
        const shown = problems.slice(0, SHOWN).join('; ');
        return problems.length > SHOWN ? `${shown}; … and ${problems.length - SHOWN} more` : shown;
    }
}
