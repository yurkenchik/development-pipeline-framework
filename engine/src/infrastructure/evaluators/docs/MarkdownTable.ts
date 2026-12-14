// VAL-FR-04 — one markdown table: its header cells, and each row's cells with its 1-based line.
export interface MarkdownTable {
    readonly line: number;
    readonly columns: ReadonlyArray<string>;
    readonly rows: ReadonlyArray<{ readonly line: number; readonly cells: ReadonlyArray<string> }>;
}
