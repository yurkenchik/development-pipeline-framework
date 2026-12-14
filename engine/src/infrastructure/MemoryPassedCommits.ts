import type { PassedCommits } from '../application/ports/PassedCommits.ts';

// CI-FR-07 — no --cache: every commit runs.
export class MemoryPassedCommits implements PassedCommits {
    private readonly keys: Set<string> = new Set();

    public has(sha: string, command: string): boolean {
        return this.keys.has(`${sha} ${command}`);
    }

    public add(sha: string, command: string): void {
        this.keys.add(`${sha} ${command}`);
    }
}
