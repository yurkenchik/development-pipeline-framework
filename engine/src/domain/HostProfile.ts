// ENG-FR-09 — the pipeline.profile §1 host inputs the write table needs.
export interface HostProfile {
    readonly docsHome: string | null;
    readonly testGlobs: ReadonlyArray<string>;
    readonly productionGlobs: ReadonlyArray<string>;
}
