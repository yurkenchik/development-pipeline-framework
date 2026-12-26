import type { OneWayDecision } from '../../domain/OneWayDecision.ts';

// ENG-FR-20 — the documents `pipeline approve` works on, as git and the docs home have them.
export interface RoomDocuments {
    // The documents of that name in every workspace the current run changed, host-relative.
    ofRun(fileName: string): ReadonlyArray<string>;
    // The document's blob hash at HEAD; null when it was never committed.
    committedBlob(path: string): string | null;
    // The diff from an approved blob to the document at HEAD; null when git no longer has that blob.
    diffSince(blob: string, path: string): string | null;
    oneWayDecisions(path: string): ReadonlyArray<OneWayDecision>;
}
