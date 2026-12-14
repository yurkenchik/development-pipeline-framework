import type { ParkedItem } from '../domain/ParkedItem.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { ParkRequest } from './ParkRequest.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-07 — anyone may park, the agent included; the current room's work continues.
export class ParkItem {
    private readonly runs: RunRepository;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.clock = clock;
    }

    public execute(request: ParkRequest): ParkedItem {
        const run = this.runs.current();
        const parked = run.park(request.item, request.belongsTo, request.raisedBy, this.clock.now());
        this.runs.save(run);
        return parked;
    }
}
