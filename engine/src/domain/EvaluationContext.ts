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
    // B8 — what "changed on this branch" is diffed against: the base branch for the run being worked on; for a run
    // from another branch, already in this tree, that run's own commit range (RunRange). Absent → the profile's base.
    readonly base?: string;
}

// B8 — the git scope the branch-scoped checks read.
export function scopeOf(context: EvaluationContext): string {
    return context.base ?? context.profile?.baseBranch ?? 'main';
}
