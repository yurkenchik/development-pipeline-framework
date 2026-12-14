// ENG-FR-13 — `pipeline resolve <ID> --as passed|tradeoff --reason "<text>"` (human only — held by G2).
export interface ResolveRequest {
    readonly constraintId: string;
    readonly as: 'passed' | 'tradeoff';
    readonly reason: string;
}
