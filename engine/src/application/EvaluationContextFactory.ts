import type { EvaluationContext } from '../domain/EvaluationContext.ts';
import type { RunSnapshot } from '../domain/RunSnapshot.ts';

// ENG-FR-12 — builds what validators see for one gate run.
export type EvaluationContextFactory = (run: RunSnapshot, full: boolean) => EvaluationContext;
