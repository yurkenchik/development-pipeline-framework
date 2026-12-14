import { join } from 'node:path';
import type { JudgmentStore } from '../application/ports/JudgmentStore.ts';
import type { Judgment } from '../domain/Judgment.ts';
import { JsonRecordFile } from './JsonRecordFile.ts';

// ENG-FR-12 — .pipeline/evidence/<branch-slug>/<stage>/judgments.json
export class FileJudgmentStore implements JudgmentStore {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public find(branchSlug: string, stage: string, constraintId: string): Judgment | null {
        return this.file(branchSlug, stage).get(constraintId);
    }

    public record(branchSlug: string, stage: string, judgment: Judgment): void {
        this.file(branchSlug, stage).put(judgment.constraintId, judgment);
    }

    private file(branchSlug: string, stage: string): JsonRecordFile<Judgment> {
        return new JsonRecordFile(join(this.root, '.pipeline', 'evidence', branchSlug, stage, 'judgments.json'));
    }
}
