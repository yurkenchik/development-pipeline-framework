// VAL-FR-03 — one row of a requirements doc's §5 re-validation ledger.
export interface LedgerRow {
    readonly requirement: string;
    readonly cells: ReadonlyArray<string>;
    readonly line: number;
}
