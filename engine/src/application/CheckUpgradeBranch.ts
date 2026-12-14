import type { BranchHistory } from './ports/BranchHistory.ts';
import { FrameworkRefRow } from '../domain/FrameworkRefRow.ts';
import { FrameworkVersion } from '../domain/FrameworkVersion.ts';

const PROFILE = 'pipeline.profile';
const LOCK = '.pipeline/framework.lock';
const SHIM = '.pipeline/bin/pipeline';
// DST-FR-10 — what an upgrade writes; anything else on the branch is real work and needs a run.
const WIRING_FILES: ReadonlyArray<string> = [PROFILE, '.pipeline/bin/pipeline', '.pipeline/framework.lock', '.pipeline/registry.json', '.claude/settings.json'];
const WIRING_FOLDERS: ReadonlyArray<string> = ['.githooks/', '.claude/skills/cl-pipeline/', '.claude/skills/cl-pipeline-check/'];

export type UpgradeVerdict = { readonly summary: string } | { readonly problems: ReadonlyArray<string> };

export interface UpgradeBranchCheck {
    // null: not an infra/ branch, so not a candidate.
    execute(branch: string, baseBranch: string): UpgradeVerdict | null;
}

// DST-FR-10 (OP-D4) — an infra/ branch that only upgrades the framework carries no run: CI accepts it when every changed
// path is wiring, the profile changed only in its Framework ref row, and a major crossed says how in a Breaking-Changes trailer.
export class CheckUpgradeBranch implements UpgradeBranchCheck {
    private readonly history: BranchHistory;

    public constructor(history: BranchHistory) {
        this.history = history;
    }

    public execute(branch: string, baseBranch: string): UpgradeVerdict | null {
        if (!branch.startsWith('infra/')) {
            return null;
        }
        const base = this.history.mergeBase(baseBranch);
        const commits = this.history.commits(base).filter((commit) => commit.sha !== base);
        const head = commits.at(-1);
        if (head === undefined) {
            return { problems: ['no commits since the base'] };
        }
        if (this.history.fileAt(base, LOCK) === null) {
            return this.firstSetup(base, head.sha);
        }
        const problems = this.history.changedSince(base)
            .filter((path) => !WIRING_FILES.includes(path) && !WIRING_FOLDERS.some((folder) => path.startsWith(folder)))
            .map((path) => `${path} is not framework wiring — an upgrade branch changes nothing else (OP-D4)`);
        const before = this.history.fileAt(base, PROFILE) ?? '';
        const after = this.history.fileAt(head.sha, PROFILE) ?? '';
        if (FrameworkRefRow.withoutRow(before) !== FrameworkRefRow.withoutRow(after)) {
            problems.push(`${PROFILE} changes more than its Framework ref row`);
        }
        const from = FrameworkRefRow.read(before)?.ref ?? '?';
        const to = FrameworkRefRow.read(after)?.ref ?? '?';
        const fromVersion = FrameworkVersion.parse(from);
        const toVersion = FrameworkVersion.parse(to);
        const explained = commits.some((commit) => /^Breaking-Changes:\s*\S/m.test(commit.message ?? ''));
        if (fromVersion !== null && toVersion !== null && toVersion.major > fromVersion.major && !explained) {
            problems.push(`${from} → ${to} crosses a major version — add a 'Breaking-Changes: <how each breaking change was handled>' trailer to the upgrade commit`);
        }
        return problems.length > 0 ? { problems } : { summary: `framework upgrade ${from} → ${to}: only wiring changed (DST-FR-10)` };
    }

    // SKL-FR-09 — the branch that first brings the framework in: nothing governed it before, so there is no run to check.
    // It must leave a wired, filled-in host; everything else it changes (CLAUDE.md, the workflow, enforcement configs) is listed for review.
    private firstSetup(base: string, head: string): UpgradeVerdict {
        const problems = [LOCK, SHIM].filter((path) => this.history.fileAt(head, path) === null).map((path) => `${path} is missing — run pipeline setup`);
        const profile = this.history.fileAt(head, PROFILE);
        if (profile !== null && profile.includes('{{')) {
            problems.push(`${PROFILE} still has {{placeholders}} — fill them before the setup PR`);
        }
        if (problems.length > 0) {
            return { problems };
        }
        const other = this.history.changedSince(base).filter((path) => !WIRING_FILES.includes(path) && !WIRING_FOLDERS.some((folder) => path.startsWith(folder)));
        const ref = FrameworkRefRow.read(profile ?? '')?.ref ?? '?';
        return { summary: `framework setup at ${ref}: the base had no framework (SKL-FR-09)${other.length > 0 ? ` · also changed: ${other.join(', ')}` : ''}` };
    }
}
