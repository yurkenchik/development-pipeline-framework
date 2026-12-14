import type { PipelineProfile } from './PipelineProfile.ts';
import type { RunSnapshot } from './RunSnapshot.ts';

// ENG-FR-12 — what a validator may look at.
export interface EvaluationContext {
    readonly hostRoot: string;
    readonly branchSlug: string;
    readonly run: RunSnapshot;
    readonly docsHome: string | null;
    readonly full: boolean;
    readonly profile: PipelineProfile | null;
    // CI-FR-15 — set by `pipeline ci`: local run records (FW-DEC-16) are not in the checkout, so their parts are not asked.
    readonly ci?: boolean;
}
