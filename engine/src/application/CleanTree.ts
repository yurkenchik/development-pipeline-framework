import type { GitRepository } from './ports/GitRepository.ts';
import { isEngineOwned } from '../domain/EngineOwnedPaths.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// CI-FR-14 (OP-C2) — a room move needs the room's work committed, so every commit falls inside exactly one room.
// The engine's own paths (.pipeline/, ROADMAP.md) may stay uncommitted (the move itself writes them).
export class CleanTree {
    private readonly git: GitRepository;

    public constructor(git: GitRepository) {
        this.git = git;
    }

    public require(move: 'advance' | 'escape'): void {
        const dirty = this.git.uncommittedPaths().filter((path) => !isEngineOwned(path));
        if (dirty.length > 0) {
            throw new PipelineRefusal('uncommitted-changes', `Commit the room's work before '${move}' — uncommitted: ${dirty.join(', ')}. CI ties every commit to the room it was made in.`);
        }
    }
}
