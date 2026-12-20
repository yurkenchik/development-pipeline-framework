// VAL-FR-01 — one `### {FEAT}-BR-NN: title` / `### {FEAT}-FR-NN: title` block of a requirements doc.
export interface Requirement {
    readonly id: string;
    readonly code: string;
    readonly kind: 'BR' | 'FR';
    readonly section: number;
    readonly title: string;
    readonly line: number;
    readonly prose: string;
    readonly fields: ReadonlyMap<string, string>;
    readonly testIds: ReadonlyArray<string>;
    // The block's text without its Re-validation line: what a round re-validates (RC-09).
    readonly body: string;
    // A retired requirement (`- **Retired:** superseded by X · merged into X · deferred — why · dropped — why`): it keeps
    // its block and ID (append-only), but no longer needs rounds, acceptance, tests or coverage. null when active.
    readonly retired: string | null;
}
