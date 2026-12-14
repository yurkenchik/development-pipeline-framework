// ENG-FR-15 — pipeline.profile §4 row: "off" or "severity → <level>".
export interface RuleOverride {
    readonly rule: string;
    readonly override: string;
    readonly reason: string;
}
