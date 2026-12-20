import type { RoomModel } from '../domain/RoomModel.ts';
import type { Violation } from '../domain/Violation.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import { RunRepository } from './RunRepository.ts';

// HK-FR-05 — `pipeline resolve VIO-NNN --as passed --reason "<text>"`: the human restored or accepted the change. Human only.
export class ResolveViolation {
    private readonly runs: RunRepository;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.clock = clock;
    }

    public execute(id: string, reason: string): Violation {
        return this.executeAll([id], reason)[0] as Violation;
    }

    // G3 — several violations under one reason, all or none: any unknown or already-resolved ID refuses the whole call.
    public executeAll(ids: ReadonlyArray<string>, reason: string): Array<Violation> {
        const run = this.runs.current();
        const now = this.clock.now();
        const resolved = ids.map((id) => run.resolveViolation(id, reason, now));
        this.runs.save(run);
        return resolved;
    }
}
