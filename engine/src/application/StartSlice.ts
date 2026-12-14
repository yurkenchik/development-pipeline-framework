import type { RoomModel } from '../domain/RoomModel.ts';
import type { SliceRecord } from '../domain/SliceRecord.ts';
import type { Clock } from './ports/Clock.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { SliceInspector } from './ports/SliceInspector.ts';
import type { StateStore } from './ports/StateStore.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { RunRepository } from './RunRepository.ts';

// ENG-FR-16 — `pipeline slice start <requirement-id>`: one requirement defined in the requirements doc.
// A fix/ branch may name its bug instead (FW-DEC-18 — the reproduction is the slice).
export class StartSlice {
    private readonly runs: RunRepository;
    private readonly inspector: SliceInspector;
    private readonly clock: Clock;

    public constructor(store: StateStore, git: GitRepository, model: RoomModel, inspector: SliceInspector, clock: Clock) {
        this.runs = new RunRepository(store, git, model);
        this.inspector = inspector;
        this.clock = clock;
    }

    public execute(sliceId: string): SliceRecord {
        const run = this.runs.current();
        const requirementHash = this.inspector.requirementHash(sliceId);
        if (requirementHash === null && run.snapshot().branchType !== 'fix') {
            throw new PipelineRefusal('unknown-requirement', `${sliceId} is not defined in a REQUIREMENTS.md under the docs home; a slice is one requirement (FW-DEC-17).`);
        }
        const slice = run.startSlice(sliceId, requirementHash, this.clock.now());
        this.runs.save(run);
        return slice;
    }
}
