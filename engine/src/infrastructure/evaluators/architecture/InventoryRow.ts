// VAL-FR-06 — one row of an architecture doc table, by column position, with its 1-based line.
export interface InventoryRow {
    readonly line: number;
    readonly cells: ReadonlyArray<string>;
}
