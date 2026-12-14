import type { FrameworkLock } from '../../domain/FrameworkLock.ts';
import type { VersionNotes } from '../../domain/UpgradeNotes.ts';

// DST-FR-09/10/15 — where framework versions come from: a git repository, fetched into the machine cache.
export interface FrameworkSource {
    // A tag, a full commit SHA, or 'latest' (the newest full release) → the concrete ref and its commit.
    resolve(repository: string, ref: string): FrameworkLock;
    // The framework folder for that commit, fetched once per machine.
    fetch(repository: string, lock: FrameworkLock): string;
    // Every versions/<v>.md in that folder.
    notes(frameworkDir: string): ReadonlyArray<VersionNotes>;
}
