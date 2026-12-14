import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { HookSettings } from '../../domain/HookSettings.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { PipelineRefusal } from '../../domain/PipelineRefusal.ts';
import { FileClaudeSettings } from '../FileClaudeSettings.ts';

// HK-FR-10 · RS-06 — the harness hooks are installed in the host (`pipeline hooks install --check` passes).
export class HooksInstalledEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RS-06';
    public readonly kind: CheckKind = 'mechanical';
    private readonly settings: HookSettings;

    public constructor(settings: HookSettings) {
        this.settings = settings;
    }

    public evaluate(context: EvaluationContext): KindResult {
        try {
            const shared = new FileClaudeSettings(context.hostRoot, 'settings.json').read() ?? {};
            const local = new FileClaudeSettings(context.hostRoot, 'settings.local.json').read();
            const problems = this.settings.problems(shared, local);
            return problems.length === 0
                ? { verdict: 'GatePassed', detail: '' }
                : { verdict: 'GateFailed', detail: `${problems.join('; ')} — the human runs 'pipeline hooks install'` };
        } catch (error: unknown) {
            if (error instanceof PipelineRefusal) {
                return { verdict: 'GateFailed', detail: error.message };
            }
            throw error;
        }
    }
}
