import type { JudgmentStore } from '../../src/application/ports/JudgmentStore.ts';
import type { ResolutionStore } from '../../src/application/ports/ResolutionStore.ts';
import type { ReportWriter } from '../../src/application/ports/ReportWriter.ts';
import type { GateReport } from '../../src/domain/GateReport.ts';
import type { Judgment } from '../../src/domain/Judgment.ts';
import type { Resolution } from '../../src/domain/Resolution.ts';

// Test doubles for the judgment, resolution and report ports.
export class InMemoryJudgments implements JudgmentStore {
    private readonly entries = new Map<string, Judgment>();

    public find(branchSlug: string, stage: string, constraintId: string): Judgment | null {
        return this.entries.get(`${branchSlug}/${stage}/${constraintId}`) ?? null;
    }

    public record(branchSlug: string, stage: string, judgment: Judgment): void {
        this.entries.set(`${branchSlug}/${stage}/${judgment.constraintId}`, judgment);
    }
}

export class InMemoryResolutions implements ResolutionStore {
    private readonly entries = new Map<string, Resolution>();

    public find(branchSlug: string, stage: string, constraintId: string): Resolution | null {
        return this.entries.get(`${branchSlug}/${stage}/${constraintId}`) ?? null;
    }

    public record(branchSlug: string, stage: string, resolution: Resolution): void {
        this.entries.set(`${branchSlug}/${stage}/${resolution.constraintId}`, resolution);
    }
}

export class InMemoryReports implements ReportWriter {
    public readonly written: Array<GateReport> = [];

    public write(_branchSlug: string, report: GateReport): string {
        this.written.push(report);
        return `.pipeline/runs/report-${this.written.length}.txt`;
    }
}
