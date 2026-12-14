import type { InventoryRow } from './InventoryRow.ts';

// VAL-FR-06 — one `### 2.x \`context\`` block of the architecture doc's design inventory.
export interface ContextInventory {
    readonly context: string;
    readonly line: number;
    readonly aggregates: ReadonlyArray<InventoryRow>;
    readonly useCases: ReadonlyArray<InventoryRow>;
    readonly ports: ReadonlyArray<InventoryRow>;
    readonly repositories: ReadonlyArray<InventoryRow>;
    readonly events: ReadonlyArray<InventoryRow>;
}
