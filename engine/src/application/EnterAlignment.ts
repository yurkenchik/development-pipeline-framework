import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { SliceInspector } from './ports/SliceInspector.ts';
import type { StateStore } from './ports/StateStore.ts';
import { CoverageSets } from '../domain/CoverageSets.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-16 — `pipeline align`: the alignment pass, only from green (TS-04). VAL-FR-09 — it records the coverage set it starts from.
export class EnterAlignment {
    private readonly runs: RunRepository;
    private readonly inspector: SliceInspector;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, inspector: SliceInspector, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.inspector = inspector;
        this.clock = clock;
    }

    public execute(): void {
        const run = this.runs.current();
        run.enterAlignment(this.clock.now(), CoverageSets.of(this.inspector.coverage()));
        this.runs.save(run);
    }
}
