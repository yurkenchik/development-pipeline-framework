import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { HookSettings } from '../../domain/HookSettings.ts';
import type { RoomModel } from '../../domain/RoomModel.ts';
import { ApprovalEvaluator } from './ApprovalEvaluator.ts';
import { ArchitectureEvaluators } from './ArchitectureEvaluators.ts';
import { ArchitectureShapeEvaluator } from './ArchitectureShapeEvaluator.ts';
import { AttestationFileEvaluator } from './AttestationFileEvaluator.ts';
import { DesignEvaluators } from './DesignEvaluators.ts';
import { DocumentationEvaluators } from './DocumentationEvaluators.ts';
import { GreenWithFullSuiteEvaluator } from './GreenWithFullSuiteEvaluator.ts';
import { OpenQuestionsEvaluator } from './OpenQuestionsEvaluator.ts';
import { RedBeforeGreenEvaluator } from './RedBeforeGreenEvaluator.ts';
import { RequirementsEvaluators } from './RequirementsEvaluators.ts';
import { RunStartEvaluators } from './RunStartEvaluators.ts';
import { TestingEvaluators } from './TestingEvaluators.ts';

// ENG-FR-12 — the validators that exist today. Every other (constraint, kind) is "validator not built (G6)".
export class DefaultEvaluators {
    private readonly registryPath: string;
    private readonly hooks: HookSettings;
    private readonly model: RoomModel;

    public constructor(registryPath: string, hooks: HookSettings, model: RoomModel) {
        this.registryPath = registryPath;
        this.hooks = hooks;
        this.model = model;
    }

    public all(): ReadonlyArray<CheckEvaluator> {
        return [
            ...new RunStartEvaluators(this.registryPath, this.hooks, this.model).all(),
            ...new RequirementsEvaluators().all(),
            ...new DocumentationEvaluators(this.model).all(),
            new OpenQuestionsEvaluator(),
            new AttestationFileEvaluator('RC-07', 'requirements-compliance', 'narration.md', null),
            ...new DesignEvaluators().all(),
            new ApprovalEvaluator('SD-02', 'system-design', 'system-design.md', 'design-authorship.md'),
            new ArchitectureShapeEvaluator(),
            ...new ArchitectureEvaluators().all(),
            new ApprovalEvaluator('AR-21', 'architecture', 'ARCHITECTURE.md', 'architecture-approval.md'),
            new RedBeforeGreenEvaluator(),
            new GreenWithFullSuiteEvaluator(),
            ...new TestingEvaluators().all(),
        ];
    }
}
