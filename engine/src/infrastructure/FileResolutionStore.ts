import { join } from 'node:path';
import type { ResolutionStore } from '../application/ports/ResolutionStore.ts';
import type { Resolution } from '../domain/Resolution.ts';
import { JsonRecordFile } from './JsonRecordFile.ts';

// ENG-FR-13 — .pipeline/attestations/<branch-slug>/<stage>/resolutions.json (human only — the G2 hook refuses the agent).
export class FileResolutionStore implements ResolutionStore {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public find(branchSlug: string, stage: string, constraintId: string): Resolution | null {
        return this.file(branchSlug, stage).get(constraintId);
    }

    public record(branchSlug: string, stage: string, resolution: Resolution): void {
        this.file(branchSlug, stage).put(resolution.constraintId, resolution);
    }

    private file(branchSlug: string, stage: string): JsonRecordFile<Resolution> {
        return new JsonRecordFile(join(this.root, '.pipeline', 'attestations', branchSlug, stage, 'resolutions.json'));
    }
}
