import type { StatusView } from '../application/StatusView.ts';
import type { RoomModel } from '../domain/RoomModel.ts';

// ENG-FR-06 — the re-entry banner the G2 session-start hook prints.
export class StatusPrinter {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    public format(view: StatusView): string {
        const lines: Array<string> = [this.headline(view)];
        if (view.pendingReturn !== null) {
            const escape = view.pendingReturn;
            lines.push(`Returning from ${escape.escapeId} (${this.model.title(escape.to)}, ${escape.reason}) → gates up to ${this.model.title(escape.returnTo)} re-run on advance`);
        }
        lines.push(`Parked for this room: ${view.parked.length === 0 ? 'none' : view.parked.join(', ')}`);
        lines.push(`Open: ${view.open.length === 0 ? 'none' : view.open.join(', ')}`);
        lines.push(`Violations: ${view.violations.length === 0 ? 'none' : `${view.violations.join(', ')} — the human resolves them before advance`}`);
        lines.push(`Drift flags: ${view.drift}`);
        if (view.due.length > 0) {
            lines.push(`Due for this room's documentation pass: ${view.due.join(', ')}`);
        }
        const gate = view.lastGate;
        const where = gate === null ? '' : gate.kind === 'runStart' ? 'Run start' : `${this.model.title(gate.room)} · ${gate.kind}`;
        lines.push(gate === null ? 'Last gate: none yet' : `Last gate: ${where} · ${gate.verdict} · ${gate.at.slice(0, 10)}`);
        return lines.join('\n');
    }

    private headline(view: StatusView): string {
        const room = view.completed ? 'complete' : view.opened ? `${this.model.title(view.room)} (entered ${view.roomEnteredAt.slice(0, 10)})` : `Run start — not passed; ${this.model.title(view.room)} opens when it does`;
        const mode = view.mode === null ? '' : ` · Mode: ${view.mode[0]?.toUpperCase()}${view.mode.slice(1)} · Slice: ${view.slice ?? 'none'}`;
        return `Pipeline · branch ${view.branch} · Room: ${room}${mode}`;
    }
}
