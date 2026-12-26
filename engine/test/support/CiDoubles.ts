import type { CommitSuite } from '../../src/application/ports/CommitSuite.ts';
import type { HumanRecords } from '../../src/application/ports/HumanRecords.ts';
import type { PassedCommits } from '../../src/application/ports/PassedCommits.ts';

// Test double for the CommitSuite port — every commit is green unless the test says otherwise.
export class ScriptedCommitSuite implements CommitSuite {
    public readonly ran: Array<string> = [];
    private readonly red: Set<string> = new Set();

    public fail(sha: string): void {
        this.red.add(sha);
    }

    public run(sha: string): { readonly passed: boolean; readonly tail: string } {
        this.ran.push(sha);
        return this.red.has(sha) ? { passed: false, tail: '1 failing' } : { passed: true, tail: '' };
    }
}

// Test double for the PassedCommits port — an in-memory SHA cache.
export class MemoryPassedCommits implements PassedCommits {
    public readonly keys: Set<string> = new Set();

    public has(sha: string, command: string): boolean {
        return this.keys.has(`${command}@${sha}`);
    }

    public add(sha: string, command: string): void {
        this.keys.add(`${command}@${sha}`);
    }
}

// Test double for the HumanRecords port.
export class StaticHumanRecords implements HumanRecords {
    private readonly lines: ReadonlyArray<string>;
    private readonly approved: ReadonlyArray<string>;

    public constructor(lines: ReadonlyArray<string> = [], approved: ReadonlyArray<string> = []) {
        this.lines = lines;
        this.approved = approved;
    }

    public resolutions(): ReadonlyArray<string> {
        return this.lines;
    }

    public approvals(): ReadonlyArray<string> {
        return this.approved;
    }
}
