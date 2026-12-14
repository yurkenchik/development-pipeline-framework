import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { RunRecords } from './RunRecords.ts';

// ENG-FR-16 · TS-03 — no slice left open; every slice ended on a passing slice run and a passing full suite.
export class GreenWithFullSuiteEvaluator implements CheckEvaluator {
    public readonly constraintId = 'TS-03';
    public readonly kind: CheckKind = 'evidence';
    private readonly records = new RunRecords();

    public evaluate(context: EvaluationContext): KindResult {
        const problems: Array<string> = [];
        if (context.run.slice !== null) {
            problems.push(`${context.run.slice} is still open`);
        }
        if (context.ci === true) {
            // CI-FR-15 — what the committed state shows (no slice left open, each one finished) is checked; the runs are local.
            const unfinished = context.run.slices.filter((slice) => slice.doneAt === null && slice.id !== context.run.slice).map((slice) => `${slice.id}: not finished`);
            const all = [...problems, ...unfinished];
            if (all.length > 0) {
                return { verdict: 'GateFailed', detail: all.join('; ') };
            }
            return context.run.slices.length === 0
                ? { verdict: 'NeedsConsideration', detail: 'no slice recorded' }
                : { verdict: 'GatePassed', detail: 'slice and full-suite runs are local records (FW-DEC-16); CI runs the full suite on every commit (CI-FR-07)' };
        }
        const byId = this.records.byId(context);
        for (const slice of context.run.slices.filter((entry) => entry.id !== context.run.slice || entry.doneAt !== null)) {
            const green = slice.greenRunId === null ? undefined : byId.get(slice.greenRunId);
            const full = slice.fullRunId === null ? undefined : byId.get(slice.fullRunId);
            if (slice.doneAt === null || green?.passed !== true || full?.passed !== true) {
                problems.push(`${slice.id}: did not end on a green slice run plus a green full suite`);
            }
        }
        if (context.run.slices.length === 0 && problems.length === 0) {
            return { verdict: 'NeedsConsideration', detail: 'no slice recorded' };
        }
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: [...new Set(problems)].join('; ') };
    }
}
