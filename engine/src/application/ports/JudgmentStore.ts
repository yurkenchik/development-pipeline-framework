import type { Judgment } from '../../domain/Judgment.ts';

// ENG-FR-12 — the agent's judgments, per branch and stage.
export interface JudgmentStore {
    find(branchSlug: string, stage: string, constraintId: string): Judgment | null;
    record(branchSlug: string, stage: string, judgment: Judgment): void;
}
