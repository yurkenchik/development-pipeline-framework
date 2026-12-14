// VAL-FR-09 · TS-04 — the coverage set an alignment pass may not shrink: requirements with a wrapper, and the wrapper IDs.
export interface CoverageSet {
    readonly requirements: ReadonlyArray<string>;
    readonly wrappers: ReadonlyArray<string>;
}
