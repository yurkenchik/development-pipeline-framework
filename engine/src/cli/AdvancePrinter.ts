import type { AdvanceResult } from '../application/AdvanceResult.ts';
import type { RoomModel } from '../domain/RoomModel.ts';

// ENG-FR-04 — what `pipeline advance` prints: each gate run, then where the run is now.
export class AdvancePrinter {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    public format(result: AdvanceResult): string {
        const lines = result.outcomes.map((outcome) => `${outcome.gate === 'RunStart' ? 'Run start' : this.model.title(outcome.room)} · ${outcome.gate} · ${outcome.verdict} — ${outcome.summary}${outcome.report === undefined ? '' : ` (${outcome.report})`}`);
        if (result.completed) {
            lines.push('Run complete.');
        } else if (result.moved) {
            lines.push(`Now in ${this.model.title(result.to)}.`);
            if (result.parkedHere.length > 0) {
                lines.push(`Parked for this room — take or drop each before its gate: ${result.parkedHere.map((item) => `${item.id} "${item.item}"`).join(', ')}`);
            }
        } else {
            lines.push(`Stays in ${this.model.title(result.to)}.`);
        }
        return lines.join('\n');
    }
}
