// CI-FR-12 — types for run-ci.mjs (the wrapper stays plain JS so the runner needs nothing but Node).
export interface CiCheckJson {
    readonly name: string;
    readonly verdict: string;
    readonly summary: string;
    readonly reportText?: string;
}
export interface CiResultJson {
    readonly branch: string;
    readonly verdict: string;
    readonly checks: ReadonlyArray<CiCheckJson>;
    readonly notice?: string | null;
}
export function annotations(result: CiResultJson): Array<string>;
export function summary(result: CiResultJson): string;
