import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import type { RoomModel } from '../../domain/RoomModel.ts';
import type { RuleRegistry } from './RuleRegistry.ts';

const MILESTONES: ReadonlyArray<number> = [1, 2, 3, 4, 5, 6];

// VAL-FR-03 · RS-04 (mechanical part) — ISO-063: no unknown or repeated toggle row; ISO-051: disabling milestones leaves the
// branch's ladder a room to work in. ISO-062 (validated before the run) and ISO-064 (a reason per off) are RS-01 / RS-03.
export class ProfileHygieneEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RS-04';
    public readonly kind: CheckKind = 'mechanical';
    private readonly registry: RuleRegistry;
    private readonly model: RoomModel;

    public constructor(registry: RuleRegistry, model: RoomModel) {
        this.registry = registry;
        this.model = model;
    }

    public evaluate(context: EvaluationContext): KindResult {
        const profile = context.profile;
        if (profile === null) {
            return { verdict: 'GateFailed', detail: 'no readable pipeline.profile' };
        }
        const problems: Array<string> = [];
        for (const row of profile.milestones.filter((entry) => !MILESTONES.includes(entry.milestone))) {
            problems.push(`milestone row ${Number.isNaN(row.milestone) ? '(unreadable)' : row.milestone} is not a milestone`);
        }
        for (const milestone of MILESTONES) {
            const rows = profile.milestones.filter((entry) => entry.milestone === milestone).length;
            if (rows > 1) {
                problems.push(`Milestone ${milestone} has ${rows} rows`);
            }
        }
        const known = new Set(this.registry.prefixes());
        for (const row of profile.ruleSets.filter((entry) => !known.has(entry.prefix))) {
            problems.push(`rule-set ${row.prefix.length === 0 ? '(unreadable)' : `${row.prefix}-`} is not in the registry`);
        }
        for (const prefix of new Set(profile.ruleSets.map((entry) => entry.prefix).filter((entry) => known.has(entry)))) {
            const rows = profile.ruleSets.filter((entry) => entry.prefix === prefix).length;
            if (rows > 1) {
                problems.push(`rule-set ${prefix}- has ${rows} rows`);
            }
        }
        const off = new Set(profile.milestones.filter((entry) => !entry.active).map((entry) => entry.milestone));
        const rooms = context.run.ladder.filter((room) => !this.model.isPass(room));
        if (rooms.length > 0 && rooms.every((room) => off.has(this.model.milestoneOf(room)))) {
            const disabled = rooms.map((room) => this.model.milestoneOf(room)).sort((a, b) => a - b).join(', ');
            problems.push(`disabling Milestones ${disabled} leaves this ladder with no room to work in`);
        }
        return problems.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: problems.join('; ') };
    }
}
