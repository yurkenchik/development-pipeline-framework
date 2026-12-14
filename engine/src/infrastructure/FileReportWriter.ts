import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReportWriter } from '../application/ports/ReportWriter.ts';
import type { GateReport } from '../domain/GateReport.ts';
import { ReportPrinter } from '../application/ReportPrinter.ts';

// ENG-FR-14 — .pipeline/runs/<branch-slug>/<timestamp>-<gate>.txt + .json
export class FileReportWriter implements ReportWriter {
    private readonly root: string;
    private readonly printer = new ReportPrinter();

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public write(branchSlug: string, report: GateReport): string {
        const directory = join('.pipeline', 'runs', branchSlug);
        mkdirSync(join(this.root, directory), { recursive: true });
        const base = join(directory, `${report.at.replaceAll(':', '-')}-${report.gate}`);
        writeFileSync(join(this.root, `${base}.txt`), `${this.printer.format(report)}\n`);
        writeFileSync(join(this.root, `${base}.json`), `${JSON.stringify(report, null, 2)}\n`);
        return `${base}.txt`;
    }
}
