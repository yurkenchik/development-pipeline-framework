// ENG-FR-20 — a decision a document marks as hard to reverse; `id` is '' when its row has none.
export interface OneWayDecision {
    readonly id: string;
    readonly decision: string;
}
