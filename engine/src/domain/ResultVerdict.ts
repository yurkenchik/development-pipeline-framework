import type { Verdict } from './Verdict.ts';

// ENG-FR-13 — a constraint's verdict in a report; 'n/a' = not part of this run (e.g. full-run-only, disabled).
export type ResultVerdict = Verdict | 'n/a';
