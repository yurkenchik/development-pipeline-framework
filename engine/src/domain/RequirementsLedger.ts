import type { LedgerRow } from './LedgerRow.ts';

// VAL-FR-03 — the §5 re-validation ledger: its header and its rows.
export interface RequirementsLedger {
    readonly columns: ReadonlyArray<string>;
    readonly rows: ReadonlyArray<LedgerRow>;
}
