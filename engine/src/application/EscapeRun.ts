import type { EscapeRecord } from '../domain/EscapeRecord.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import type { Clock } from './ports/Clock.ts';
import type { EscapeRequest } from './EscapeRequest.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { StateStore } from './ports/StateStore.ts';
import { CleanTree } from './CleanTree.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-05 — the only backward move. That only the human runs it is held by the G2 hook, not here (OP-2).
export class EscapeRun {
    private readonly runs: RunRepository;
    private readonly clock: Clock;
    private readonly git: GitRepository;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.clock = clock;
        this.git = git;
    }

    public execute(request: EscapeRequest): EscapeRecord {
        new CleanTree(this.git).require('escape');
        const run = this.runs.current();
        const record = run.escapeTo(request.to, request.reason, request.trigger, this.clock.now(), this.git.head());
        this.runs.save(run);
        return record;
    }
}
