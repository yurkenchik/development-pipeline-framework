import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HumanRecords } from '../application/ports/HumanRecords.ts';
import type { Approval } from '../domain/Approval.ts';
import type { Resolution } from '../domain/Resolution.ts';

// CI-FR-10 — .pipeline/attestations/<branch-slug>/<stage>/resolutions.json and approval.json, every stage.
export class FileHumanRecords implements HumanRecords {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public resolutions(branchSlug: string): ReadonlyArray<string> {
        return this.stages(branchSlug).flatMap((stage) => {
            const all = this.read<Record<string, Resolution>>(branchSlug, stage, 'resolutions.json') ?? {};
            return Object.values(all).map((resolution) => `${stage} ${resolution.constraintId} as ${resolution.as}: ${resolution.reason}`);
        });
    }

    // ENG-FR-20
    public approvals(branchSlug: string): ReadonlyArray<string> {
        return this.stages(branchSlug).flatMap((stage) => {
            const approval = this.read<Approval>(branchSlug, stage, 'approval.json');
            if (approval === null) {
                return [];
            }
            const decisions = approval.decisions.length === 0 ? 'none listed' : approval.decisions.join(', ');
            const note = approval.note === null ? '' : `; note: ${approval.note}`;
            return [`${stage} ${approval.constraintId} approved: ${approval.documents.map((document) => document.path).join(', ')}; one-way decisions: ${decisions}${note}`];
        });
    }

    private stages(branchSlug: string): Array<string> {
        const folder = join(this.root, '.pipeline', 'attestations', branchSlug);
        return existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort() : [];
    }

    private read<T>(branchSlug: string, stage: string, name: string): T | null {
        const file = join(this.root, '.pipeline', 'attestations', branchSlug, stage, name);
        return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as T : null;
    }
}
