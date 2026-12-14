// ENG-FR-13 — the human's resolution (`pipeline resolve`): GatePassed ("the AI is wrong") or a trade-off, always with a reason.
export interface Resolution {
    readonly constraintId: string;
    readonly as: 'passed' | 'tradeoff';
    readonly reason: string;
    readonly at: string;
}
