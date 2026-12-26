import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ApprovalStore } from '../application/ports/ApprovalStore.ts';
import type { Approval } from '../domain/Approval.ts';

// ENG-FR-20 — .pipeline/attestations/<branch-slug>/<stage>/approval.json (human only — the G2 hook refuses the agent).
export class FileApprovalStore implements ApprovalStore {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public find(branchSlug: string, stage: string): Approval | null {
        const path = this.path(branchSlug, stage);
        return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as Approval : null;
    }

    public record(branchSlug: string, stage: string, approval: Approval): void {
        const path = this.path(branchSlug, stage);
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.${process.pid}.tmp`;
        writeFileSync(temporary, `${JSON.stringify(approval, null, 2)}\n`);
        renameSync(temporary, path);
    }

    private path(branchSlug: string, stage: string): string {
        return join(this.root, '.pipeline', 'attestations', branchSlug, stage, 'approval.json');
    }
}
