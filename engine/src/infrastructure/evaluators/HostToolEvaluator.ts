import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { CommandResult } from '../../domain/CommandResult.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { ShellTestCommandRunner } from '../ShellTestCommandRunner.ts';

const SHOWN_OUTPUT = 600;

// OP-V1 · VAL-FR-07 / VAL-FR-10 — a mechanical part the host's own tool decides: the pipeline.profile §7 command, run in the
// host root. Exit 0 → GatePassed; anything else → GateFailed with the end of its output. One run per command per gate.
export class HostToolEvaluator implements CheckEvaluator {
    public readonly constraintId: string;
    public readonly kind: CheckKind = 'mechanical';
    private readonly runs: Map<string, CommandResult>;

    public constructor(constraintId: string, runs: Map<string, CommandResult>) {
        this.constraintId = constraintId;
        this.runs = runs;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const command = context.profile?.checkCommands.find((row) => row.constraints.includes(this.constraintId))?.command;
        if (command === undefined) {
            return { verdict: 'GateFailed', detail: `no check command for ${this.constraintId} in pipeline.profile §7` };
        }
        const key = `${context.hostRoot}\u0000${command}`;
        const result = this.runs.get(key) ?? new ShellTestCommandRunner(context.hostRoot).run(command);
        this.runs.set(key, result);
        if (result.exitCode === 0) {
            return { verdict: 'GatePassed', detail: '' };
        }
        const output = result.outputTail.replace(/\s+/g, ' ').trim();
        return { verdict: 'GateFailed', detail: `${command} → exit ${result.exitCode}: ${output.length > SHOWN_OUTPUT ? `…${output.slice(-SHOWN_OUTPUT)}` : output}` };
    }
}
