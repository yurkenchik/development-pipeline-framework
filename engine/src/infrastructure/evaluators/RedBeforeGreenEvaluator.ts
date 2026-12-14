import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { RunRecords } from './RunRecords.ts';

// ENG-FR-16 / ENG-FR-17 · TS-02 — every slice that went green has a failing run recorded before it (or, on fix/,
// a human-attested repro-impossible); on fix/ the branch's first record is a failing reproduction.
export class RedBeforeGreenEvaluator implements CheckEvaluator {
    public readonly constraintId = 'TS-02';
    public readonly kind: CheckKind = 'evidence';
    private readonly records = new RunRecords();

    public evaluate(context: EvaluationContext): KindResult {
        const slices = context.run.slices;
        if (slices.length === 0) {
            return { verdict: 'NeedsConsideration', detail: 'no slice recorded — production changes cannot be matched to red runs yet (G6)' };
        }
        if (context.ci === true) {
            // CI-FR-15 — the red runs never reach CI; Layer 1 refused production writes until each was captured.
            return { verdict: 'GatePassed', detail: 'red runs are local records (FW-DEC-16), held at Layer 1; CI checks the commit order (CI-FR-06)' };
        }
        const byId = this.records.byId(context);
        const problems: Array<string> = [];
        for (const slice of slices) {
            if (slice.reproImpossible) {
                continue;
            }
            const red = slice.redRunId === null ? undefined : byId.get(slice.redRunId);
            if (red === undefined || red.passed) {
                problems.push(`${slice.id}: no failing run recorded`);
                continue;
            }
            const green = slice.greenRunId === null ? undefined : byId.get(slice.greenRunId);
            if (green !== undefined && green.at < red.at) {
                problems.push(`${slice.id}: passing run before the failing one`);
            }
        }
        if (context.run.branchType === 'fix' && !slices.some((slice) => slice.reproImpossible)) {
            const first = this.records.all(context)[0];
            if (first !== undefined && first.passed) {
                problems.push(`first run record ${first.id} is not a failing reproduction (FW-DEC-18)`);
            }
        }
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: problems.join('; ') };
    }
}
