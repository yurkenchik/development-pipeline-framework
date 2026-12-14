import type { CheckKind } from './CheckKind.ts';
import type { ResultVerdict } from './ResultVerdict.ts';
import type { Severity } from './Severity.ts';

// ENG-FR-14 — one line of a ValidationRun report.
export interface ConstraintResult {
    readonly id: string;
    readonly title: string;
    readonly severity: Severity;
    readonly kinds: ReadonlyArray<CheckKind>;
    readonly layer: string;
    readonly verdict: ResultVerdict;
    readonly detail: string;
}
