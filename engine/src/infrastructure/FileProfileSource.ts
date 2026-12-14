import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProfileSource } from '../application/ports/ProfileSource.ts';
import type { CheckCommand } from '../domain/CheckCommand.ts';
import type { FrameworkRef } from '../domain/FrameworkRef.ts';
import type { LadderOverrideRow } from '../domain/LadderOverrideRow.ts';
import type { MilestoneToggle } from '../domain/MilestoneToggle.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import type { RuleOverride } from '../domain/RuleOverride.ts';
import type { RuleSetToggle } from '../domain/RuleSetToggle.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

const DOCS_HOME = 'Documentation home';
const TEST_PATHS = 'Test paths (globs)';
const PRODUCTION_PATHS = 'Production paths (globs)';
const SLICE_COMMAND = 'Slice test command';
const FULL_COMMAND = 'Full-suite command';
const BASE_BRANCH = 'Base branch';
const FRAMEWORK_REF = 'Framework ref';
const LADDER_ROW = /^Ladder override: `([a-z]+)\/`$/;

// ENG-FR-09 / ENG-FR-15 — reads <host>/pipeline.profile. §1 values are the `backticked` parts before any " — " comment
// (" · " separates several globs). Rows still holding a {{placeholder}} are template rows: required ones fail, optional ones are ignored.
export class FileProfileSource implements ProfileSource {
    private readonly path: string;

    public constructor(hostRoot: string) {
        this.path = join(hostRoot, 'pipeline.profile');
    }

    public load(): PipelineProfile {
        if (!existsSync(this.path)) {
            throw new PipelineRefusal('profile-missing', `No pipeline.profile at ${this.path}. Wire the repo with cl-pipeline-init first.`);
        }
        const content = readFileSync(this.path, 'utf8');
        const sections = this.sections(content);
        const inputs = new Map((sections.get(1) ?? []).map((cells) => [cells[0] ?? '', cells[1] ?? ''] as [string, string]));
        return {
            docsHome: this.values(inputs, DOCS_HOME, true)[0] ?? null,
            testGlobs: this.required(inputs, TEST_PATHS),
            productionGlobs: this.required(inputs, PRODUCTION_PATHS),
            sliceTestCommand: this.values(inputs, SLICE_COMMAND, false)[0] ?? null,
            fullSuiteCommand: this.values(inputs, FULL_COMMAND, false)[0] ?? null,
            baseBranch: this.values(inputs, BASE_BRANCH, false)[0] ?? 'main',
            ladderOverrides: this.ladders(inputs),
            milestones: this.milestones(sections.get(2) ?? []),
            ruleSets: this.ruleSets(sections.get(3) ?? []),
            overrides: this.overrides(sections.get(4) ?? []),
            checkCommands: this.checkCommands(sections.get(7) ?? []),
            frameworkRef: this.frameworkRef(inputs),
            fingerprint: createHash('sha256').update(content).digest('hex'),
        };
    }

    // "## N." → the cells of every table row in that section (header and separator rows dropped).
    private sections(content: string): Map<number, Array<Array<string>>> {
        const sections = new Map<number, Array<Array<string>>>();
        let current: number | null = null;
        for (const line of content.split('\n')) {
            const heading = /^## (\d+)\.\s/.exec(line);
            if (line.startsWith('## ')) {
                current = heading === null ? null : Number(heading[1]);
                continue;
            }
            if (current === null || !line.trim().startsWith('|') || /^\|[\s|:-]+\|$/.test(line.trim())) {
                continue;
            }
            const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
            if (['Input', 'Milestone', 'Rule-set', 'Rule ID'].includes(cells[0] ?? '')) {
                continue;
            }
            sections.set(current, [...(sections.get(current) ?? []), cells]);
        }
        return sections;
    }

    private required(inputs: Map<string, string>, name: string): ReadonlyArray<string> {
        const values = this.values(inputs, name, true);
        if (values.length === 0) {
            throw new PipelineRefusal('profile-incomplete', `pipeline.profile §1 has no '${name}' row with a value. Add it (see the profile template).`);
        }
        return values;
    }

    private values(inputs: Map<string, string>, name: string, globs: boolean): Array<string> {
        const cell = inputs.get(name);
        if (cell === undefined) {
            return [];
        }
        const spans = [...(cell.split(' — ')[0] ?? '').matchAll(/`([^`]+)`/g)].map((match) => match[1] as string);
        const values = (globs ? spans.flatMap((span) => span.split(' · ')) : spans).map((value) => value.trim()).filter((value) => value.length > 0);
        if (values.some((value) => value.includes('{{'))) {
            throw new PipelineRefusal('profile-incomplete', `pipeline.profile §1 '${name}' still holds a template placeholder.`);
        }
        return values;
    }

    // CI-FR-12 — `| Framework ref | \`<repository>\` @ \`<tag or commit>\` |`; a template row counts as absent.
    private frameworkRef(inputs: Map<string, string>): FrameworkRef | null {
        const cell = inputs.get(FRAMEWORK_REF);
        const match = /`([^`]+)`\s*@\s*`([^`]+)`/.exec((cell ?? '').split(' — ')[0] ?? '');
        if (match === null || (match[0] ?? '').includes('{{')) {
            return null;
        }
        return { repository: (match[1] ?? '').trim(), ref: (match[2] ?? '').trim() };
    }

    private ladders(inputs: Map<string, string>): Array<LadderOverrideRow> {
        return [...inputs.entries()].flatMap(([name, cell]) => {
            const match = LADDER_ROW.exec(name);
            const ladder = /`([^`]+)`/.exec(cell)?.[1] ?? '';
            if (match === null || ladder.includes('{{')) {
                return [];
            }
            return [{ branchType: match[1] as string, ladder: ladder.split('→').map((room) => room.trim()), reason: (cell.split(' — ')[1] ?? '').trim() }];
        });
    }

    private milestones(rows: Array<Array<string>>): Array<MilestoneToggle> {
        return rows.map((cells) => ({ milestone: Number(/^(\d+)/.exec(cells[0] ?? '')?.[1] ?? NaN), active: (cells[1] ?? '') === 'on', reason: this.reason(cells[2]) }))
            .filter((row) => !Number.isNaN(row.milestone));
    }

    private ruleSets(rows: Array<Array<string>>): Array<RuleSetToggle> {
        return rows.map((cells) => ({ prefix: (/`([A-Z]{3})-`/.exec(cells[1] ?? '')?.[1]) ?? '', active: (cells[2] ?? '') === 'on', reason: this.reason(cells[3]) }))
            .filter((row) => row.prefix.length > 0);
    }

    private overrides(rows: Array<Array<string>>): Array<RuleOverride> {
        return rows.filter((cells) => !(cells.join('|')).includes('{{'))
            .map((cells) => ({ rule: (cells[0] ?? '').replaceAll('`', '').trim(), override: (cells[1] ?? '').trim(), reason: this.reason(cells[2]) }))
            .filter((row) => /^[A-Z]{3}-\d{3}$/.test(row.rule));
    }

    // OP-V1 — `| \`AR-01\` · \`AR-03\` | \`<command>\` — comment |`; template rows ({{…}}) are ignored.
    private checkCommands(rows: Array<Array<string>>): Array<CheckCommand> {
        return rows.filter((cells) => !(cells.join('|')).includes('{{')).flatMap((cells) => {
            const constraints = [...(cells[0] ?? '').matchAll(/[A-Z]{2}-\d{2}/g)].map((match) => match[0]);
            const command = /`([^`]+)`/.exec((cells[1] ?? '').split(' — ')[0] ?? '')?.[1]?.trim() ?? '';
            return constraints.length === 0 || command.length === 0 ? [] : [{ constraints, command }];
        });
    }

    private reason(cell: string | undefined): string {
        const text = (cell ?? '').trim();
        return text.startsWith('(') ? '' : text;
    }
}
