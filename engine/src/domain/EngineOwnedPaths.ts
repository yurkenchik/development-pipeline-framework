// ENG-FR-08 · CI-FR-14 — paths the engine itself writes during a move, so they are never a room's work:
// its own state under .pipeline/, and ROADMAP.md, where Final adds the run's leftover parked items (FW-DEC-28).
// One definition for every place that asks — the shell guard, the clean-tree check, pre-commit, pre-push and CI.
const ENGINE_FOLDER = '.pipeline/';
const ROADMAP = 'ROADMAP.md';

export function isEngineOwned(path: string): boolean {
    return path.startsWith(ENGINE_FOLDER) || path === ROADMAP;
}
