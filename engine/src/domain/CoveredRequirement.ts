// VAL-FR-08 — one requirement as the trace scan sees it: the derived test IDs quoting it, and the code sites annotated with it.
export interface CoveredRequirement {
    readonly id: string;
    readonly tests: ReadonlyArray<string>;
    readonly code: ReadonlyArray<string>;
}
