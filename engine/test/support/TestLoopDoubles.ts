import type { RunRecordStore } from '../../src/application/ports/RunRecordStore.ts';
import type { SliceInspector } from '../../src/application/ports/SliceInspector.ts';
import type { TestCommandRunner } from '../../src/application/ports/TestCommandRunner.ts';
import type { CommandResult } from '../../src/domain/CommandResult.ts';
import type { CoverageMap } from '../../src/domain/CoverageMap.ts';
import type { CoverageScan } from '../../src/domain/CoverageScan.ts';
import type { RunRecord } from '../../src/domain/RunRecord.ts';

// Test double — each command exits with whatever the test scripted (default 0).
export class ScriptedCommands implements TestCommandRunner {
    public readonly ran: Array<string> = [];
    private readonly exits = new Map<string, number>();

    public exit(command: string, code: number): void {
        this.exits.set(command, code);
    }

    public run(command: string): CommandResult {
        this.ran.push(command);
        const exitCode = this.exits.get(command) ?? 0;
        return { exitCode, outputTail: exitCode === 0 ? 'ok' : 'expected true, got false' };
    }
}

export class InMemoryRunRecords implements RunRecordStore {
    public readonly records: Array<RunRecord> = [];
    public readonly coverageMaps: Array<CoverageMap> = [];

    public saveCoverageMap(_branchSlug: string, map: CoverageMap): void {
        this.coverageMaps.push(map);
    }

    public save(_branchSlug: string, record: RunRecord): void {
        this.records.push(record);
    }

    public list(_branchSlug: string): ReadonlyArray<RunRecord> {
        return this.records;
    }
}

// Test double — the hashes the engine compares, set by the test.
export class FakeSliceInspector implements SliceInspector {
    public testHash = 'tests-v1';
    public requirementHashes = new Map<string, string>([['NEWS-FR-01', 'req-v1'], ['NEWS-FR-02', 'req-v1']]);
    public reproImpossibleRecorded = false;
    public scan: CoverageScan = { requirements: [{ id: 'NEWS-FR-01', tests: ['NEWS-FR-01-UNIT-TST-01'], code: ['src/main/Feed.ts:3'] }], orphans: [] };

    public coverage(): CoverageScan {
        return this.scan;
    }

    public testFilesHash(_sliceId: string): string {
        return this.testHash;
    }

    public requirementHash(sliceId: string): string | null {
        return this.requirementHashes.get(sliceId) ?? null;
    }

    public reproImpossible(_branchSlug: string): boolean {
        return this.reproImpossibleRecorded;
    }

    public head(): string {
        return 'abc1234';
    }
}
