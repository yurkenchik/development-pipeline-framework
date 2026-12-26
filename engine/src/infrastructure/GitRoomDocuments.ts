import type { RoomDocuments } from '../application/ports/RoomDocuments.ts';
import type { OneWayDecision } from '../domain/OneWayDecision.ts';
import { OneWayDecisions } from './evaluators/docs/OneWayDecisions.ts';
import { DocsTree } from './evaluators/docs/DocsTree.ts';

// ENG-FR-20 — the current run's documents, found the way the Design and Architecture gates find them (OP-V4).
export class GitRoomDocuments implements RoomDocuments {
    private readonly tree: DocsTree;

    public constructor(hostRoot: string, docsHome: string, baseBranch: string) {
        this.tree = new DocsTree(hostRoot, docsHome, baseBranch);
    }

    public ofRun(fileName: string): ReadonlyArray<string> {
        return this.tree.branchWorkspaces().map((workspace) => `${workspace}/${fileName}`).filter((path) => this.tree.exists(path));
    }

    public committedBlob(path: string): string | null {
        return this.tree.git.blobAt('HEAD', path);
    }

    public diffSince(blob: string, path: string): string | null {
        return this.tree.git.diffSince(blob, path);
    }

    public oneWayDecisions(path: string): ReadonlyArray<OneWayDecision> {
        return new OneWayDecisions().of(this.tree.read(path) ?? '');
    }
}
