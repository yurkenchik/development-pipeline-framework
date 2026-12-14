import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { DriftFlag } from './DriftFlag.ts';
import { RunRepository } from './RunRepository.ts';

// HK-FR-08 — `pipeline drift "<summary>" --belongs <room>`: the agent logs each drift flag it raised (FW-DEC-29).
export class RecordDrift {
    private readonly runs: RunRepository;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.clock = clock;
    }

    public execute(summary: string, belongs: string): DriftFlag {
        const run = this.runs.current();
        const room = run.recordDrift(summary, belongs, this.clock.now());
        this.runs.save(run);
        return { summary: summary.trim(), belongs: room, count: run.driftCount() };
    }
}
