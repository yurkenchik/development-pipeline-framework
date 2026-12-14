import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoadmapSink } from '../application/ports/RoadmapSink.ts';
import type { ParkedItem } from '../domain/ParkedItem.ts';

const TITLES: Readonly<Record<string, string>> = {
    requirements: 'Requirements', design: 'Design', architecture: 'Architecture', testing: 'Testing', final: 'Final check', roadmap: 'roadmap',
};

// ENG-FR-08 — appends leftovers to ROADMAP.md (host root until E5 supplies the docs home); never rewrites what is there.
export class FileRoadmapSink implements RoadmapSink {
    private readonly path: string;

    public constructor(directory: string) {
        this.path = join(directory, 'ROADMAP.md');
    }

    public append(branch: string, items: ReadonlyArray<ParkedItem>): void {
        if (!existsSync(this.path)) {
            writeFileSync(this.path, '# Roadmap\n');
        }
        const date = (items[0]?.resolvedOn ?? '').slice(0, 10);
        const rows = items.map((item) => `| ${item.id} | ${TITLES[item.raisedIn] ?? item.raisedIn} → ${TITLES[item.belongsTo] ?? item.belongsTo} | ${item.item} | ${item.raisedBy} | ${item.date.slice(0, 10)} |`);
        appendFileSync(this.path, [
            '',
            `## Parked from \`${branch}\` · ${date}`,
            '',
            '| ID | Raised in → belongs to | Item | Raised by | Date |',
            '|----|------------------------|------|-----------|------|',
            ...rows,
            '',
        ].join('\n'));
    }
}
