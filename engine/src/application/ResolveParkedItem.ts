import type { ParkedItem } from '../domain/ParkedItem.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-08 — `pipeline park take PARK-NNN` / `pipeline park drop PARK-NNN --reason "<text>"`.
export class ResolveParkedItem {
    private readonly runs: RunRepository;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.clock = clock;
    }

    public take(id: string): ParkedItem {
        const run = this.runs.current();
        const resolved = run.takeParked(id, this.clock.now());
        this.runs.save(run);
        return resolved;
    }

    public drop(id: string, reason: string): ParkedItem {
        const run = this.runs.current();
        const resolved = run.dropParked(id, reason, this.clock.now());
        this.runs.save(run);
        return resolved;
    }
}
