import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { HookSettings } from '../../domain/HookSettings.ts';
import type { RoomModel } from '../../domain/RoomModel.ts';
import { DisabledBlockingSignOffEvaluator } from './DisabledBlockingSignOffEvaluator.ts';
import { HooksInstalledEvaluator } from './HooksInstalledEvaluator.ts';
import { ProfileHygieneEvaluator } from './ProfileHygieneEvaluator.ts';
import { ProfileValidityEvaluator } from './ProfileValidityEvaluator.ts';
import { RuleRegistry } from './RuleRegistry.ts';
import { ToggleCompletenessEvaluator } from './ToggleCompletenessEvaluator.ts';

// ENG-FR-15 / HK-FR-10 — RS-01, RS-02, RS-03 (mechanical part), RS-04 (mechanical part), RS-06, in that order.
export class RunStartEvaluators {
    private readonly registry: RuleRegistry;
    private readonly hooks: HookSettings;
    private readonly model: RoomModel;

    public constructor(registryPath: string, hooks: HookSettings, model: RoomModel) {
        this.registry = new RuleRegistry(registryPath);
        this.hooks = hooks;
        this.model = model;
    }

    public all(): ReadonlyArray<CheckEvaluator> {
        return [new ProfileValidityEvaluator(this.registry), new DisabledBlockingSignOffEvaluator(this.registry), new ToggleCompletenessEvaluator(this.registry),
            new ProfileHygieneEvaluator(this.registry, this.model),
            new HooksInstalledEvaluator(this.hooks)];
    }
}
