import type { RoadmapSink } from '../../src/application/ports/RoadmapSink.ts';
import type { ParkedItem } from '../../src/domain/ParkedItem.ts';

// Test double for the RoadmapSink port — remembers what would have gone to ROADMAP.md.
export class RecordingRoadmapSink implements RoadmapSink {
    public readonly received: Array<{ branch: string; items: ReadonlyArray<ParkedItem> }> = [];

    public append(branch: string, items: ReadonlyArray<ParkedItem>): void {
        this.received.push({ branch, items });
    }
}
