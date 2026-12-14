import type { WriteDecision } from '../../domain/WriteDecision.ts';

// HK-FR-01 — "may the agent write this path?", asked with the session's working folder and the tool's path as given.
export type WriteGuard = (cwd: string, path: string) => WriteDecision;
