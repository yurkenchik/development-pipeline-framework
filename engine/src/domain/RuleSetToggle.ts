// ENG-FR-15 — pipeline.profile §3 row (prefix without the dash, e.g. "REQ").
export interface RuleSetToggle {
    readonly prefix: string;
    readonly active: boolean;
    readonly reason: string;
}
