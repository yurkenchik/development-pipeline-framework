import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HumanRecords } from '../application/ports/HumanRecords.ts';
import type { Resolution } from '../domain/Resolution.ts';

// CI-FR-10 — .pipeline/attestations/<branch-slug>/<stage>/resolutions.json, every stage.
export class FileHumanRecords implements HumanRecords {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public resolutions(branchSlug: string): ReadonlyArray<string> {
        const folder = join(this.root, '.pipeline', 'attestations', branchSlug);
        if (!existsSync(folder)) {
            return [];
        }
        return readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort().flatMap((stage) => {
            const file = join(folder, stage, 'resolutions.json');
            if (!existsSync(file)) {
                return [];
            }
            const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Resolution>;
            return Object.values(all).map((resolution) => `${stage} ${resolution.constraintId} as ${resolution.as}: ${resolution.reason}`);
        });
    }
}
