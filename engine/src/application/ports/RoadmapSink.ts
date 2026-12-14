import type { ParkedItem } from '../../domain/ParkedItem.ts';

// ENG-FR-08 — where leftovers go at Final (ROADMAP.md). The docs-home location arrives with the profile in E5.
export interface RoadmapSink {
    append(branch: string, items: ReadonlyArray<ParkedItem>): void;
}
