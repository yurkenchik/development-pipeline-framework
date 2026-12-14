import type { CheckCommand } from './CheckCommand.ts';
import type { FrameworkRef } from './FrameworkRef.ts';
import type { HostProfile } from './HostProfile.ts';
import type { LadderOverrideRow } from './LadderOverrideRow.ts';
import type { MilestoneToggle } from './MilestoneToggle.ts';
import type { RuleOverride } from './RuleOverride.ts';
import type { RuleSetToggle } from './RuleSetToggle.ts';

// ENG-FR-15 — the whole host profile; fingerprint changes whenever the file does.
export interface PipelineProfile extends HostProfile {
    readonly sliceTestCommand: string | null;
    readonly fullSuiteCommand: string | null;
    // OP-V4 — what the history checks diff against; `main` unless the profile says otherwise.
    readonly baseBranch: string;
    // OP-V1 — §7: the host's check command per host-tool constraint.
    readonly checkCommands: ReadonlyArray<CheckCommand>;
    readonly milestones: ReadonlyArray<MilestoneToggle>;
    readonly ruleSets: ReadonlyArray<RuleSetToggle>;
    readonly overrides: ReadonlyArray<RuleOverride>;
    readonly ladderOverrides: ReadonlyArray<LadderOverrideRow>;
    readonly fingerprint: string;
    // CI-FR-12 (OP-C5) — `Framework ref` in §1; null when the row is absent or still a template.
    readonly frameworkRef?: FrameworkRef | null;
}
