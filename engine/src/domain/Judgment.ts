// ENG-FR-12 — the agent's recorded judgment (`pipeline judge`): a pass, or a concern (FW-DEC-34).
export interface Judgment {
    readonly constraintId: string;
    readonly verdict: 'pass' | 'concern';
    readonly concern: string | null;
    readonly at: string;
}
