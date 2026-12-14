import type { GateReport } from '../../domain/GateReport.ts';

// ENG-FR-14 — keeps every ValidationRun report; returns where it went.
export interface ReportWriter {
    write(branchSlug: string, report: GateReport): string;
}
