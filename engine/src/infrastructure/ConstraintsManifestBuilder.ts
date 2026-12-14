import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Constraint } from '../domain/Constraint.ts';
import type { ConstraintsManifest } from '../domain/ConstraintsManifest.ts';
import { ConstraintsMarkdownParser } from './ConstraintsMarkdownParser.ts';

const GATES: Readonly<Record<string, { milestone: number; gate: string }>> = {
    '07-orchestrator': { milestone: 0, gate: 'RunStart' },
    '01-requirements-compliance': { milestone: 1, gate: 'RequirementsCompliance' },
    '02-system-design': { milestone: 2, gate: 'SystemDesign' },
    '03-architecture': { milestone: 3, gate: 'Architecture' },
    '04-documentation-maintenance': { milestone: 4, gate: 'DocumentationMaintenance' },
    '05-testing': { milestone: 5, gate: 'Testing' },
};

interface RegistryRule {
    readonly id: string;
    readonly earliest_milestone: number | string;
}

// ENG-FR-11 — builds engine/data/constraints.json from every milestone's CONSTRAINTS.md and checks that every rule
// of a milestone is cited exactly once by that milestone's constraints.
export class ConstraintsManifestBuilder {
    private readonly frameworkRoot: string;
    private readonly parser = new ConstraintsMarkdownParser();

    public constructor(frameworkRoot: string) {
        this.frameworkRoot = frameworkRoot;
    }

    public build(): ConstraintsManifest {
        const milestonesDir = join(this.frameworkRoot, 'milestones');
        const sources = readdirSync(milestonesDir).filter((name) => GATES[name] !== undefined).sort((a, b) => (GATES[a]?.milestone ?? 0) - (GATES[b]?.milestone ?? 0));
        const constraints: Array<Constraint> = [];
        for (const name of sources) {
            const target = GATES[name] as { milestone: number; gate: string };
            constraints.push(...this.parser.parse(readFileSync(join(milestonesDir, name, 'CONSTRAINTS.md'), 'utf8'), target.milestone, target.gate));
        }
        return { generatedFrom: sources.map((name) => `milestones/${name}/CONSTRAINTS.md`), constraints };
    }

    public render(manifest: ConstraintsManifest): string {
        return `${JSON.stringify(manifest, null, 2)}\n`;
    }

    public coverageProblems(manifest: ConstraintsManifest): Array<string> {
        const registry = JSON.parse(readFileSync(join(this.frameworkRoot, 'milestones', '06-pipeline-rules', 'registry.json'), 'utf8')) as { rules: Array<RegistryRule> };
        const problems: Array<string> = [];
        for (const rule of registry.rules) {
            if (typeof rule.earliest_milestone !== 'number') {
                continue;
            }
            const owners = manifest.constraints.filter((constraint) => constraint.milestone === rule.earliest_milestone);
            const citations = owners.reduce((count, constraint) => count + constraint.rules.filter((id) => id === rule.id).length, 0);
            if (citations === 0 && owners.length > 0) {
                problems.push(`${rule.id} (milestone ${rule.earliest_milestone}) is not cited by any constraint`);
            } else if (citations > 1) {
                problems.push(`${rule.id} (milestone ${rule.earliest_milestone}) is cited ${citations} times`);
            }
        }
        return problems;
    }
}
