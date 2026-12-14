// ENG-FR-01 — a pipeline.profile §1 "Ladder override: `<type>/`" row.
export interface LadderOverrideRow {
    readonly branchType: string;
    readonly ladder: ReadonlyArray<string>;
    readonly reason: string;
}
