import type { RoomContext } from '../application/RoomContext.ts';
import type { StatusView } from '../application/StatusView.ts';
import type { RoomModel } from '../domain/RoomModel.ts';
import { StatusPrinter } from './StatusPrinter.ts';

// HK-FR-07 — the harness caps additionalContext at 10,000 characters; stay clear of it.
const LIMIT = 9_500;
const DRIFT_RULE = 'Drift (FW-DEC-29): deciding or producing something that belongs to another room is drift; reading and asking to understand never is. '
    + 'When it happens, say so in one line, offer to park it for a later room (pipeline park "<item>" --for <room>; an earlier room is an Escape the human decides), '
    + 'and log the flag: pipeline drift "<summary>" --belongs <room>.';
const HUMAN_ONLY = "Human-only: 'pipeline approve', 'pipeline escape' and 'pipeline resolve' are the human's to run in their own terminal. Propose them, never run them.";

// HK-FR-06 / HK-FR-07 — the text the session-start and user-prompt-submit hooks put in front of the agent.
export class RoomContextPrinter {
    private readonly model: RoomModel;

    public constructor(model: RoomModel) {
        this.model = model;
    }

    // HK-FR-06 — the status banner, the room's purpose and the two standing rules.
    public sessionStart(context: RoomContext): string {
        if (context.status === null) {
            return context.notice ?? '';
        }
        const lines = [new StatusPrinter(this.model).format(context.status)];
        if (context.brief !== null) {
            lines.push(`Purpose of this room: ${context.brief.purpose}`);
        }
        lines.push(DRIFT_RULE, HUMAN_ONLY);
        return this.capped(lines, []);
    }

    // HK-FR-07 — room · mode · slice first (never trimmed), the run's open lines, the rules, then the brief's table.
    public everyPrompt(context: RoomContext): string {
        const status = context.status;
        if (status === null) {
            return context.notice ?? '';
        }
        const head = [
            `${this.roomLine(status)} · branch ${status.branch}`,
            `Parked for this room: ${status.parked.length === 0 ? 'none' : status.parked.join(', ')}`,
            `Open: ${status.open.length === 0 ? 'none' : status.open.join(', ')}`,
            `Violations: ${status.violations.length === 0 ? 'none' : `${status.violations.join(', ')} — the human resolves them before advance`}`,
            `Drift flags: ${status.drift}`,
            ...(status.due.length === 0 ? [] : [`Due for this room's documentation pass: ${status.due.join(', ')}`]),
            DRIFT_RULE,
            HUMAN_ONLY,
        ];
        const table = context.brief === null || context.brief.belongs.length === 0
            ? []
            : ['', `Belongs here / Belongs elsewhere (${this.model.title(status.room)} brief):`, ...context.brief.belongs];
        return this.capped(head, table);
    }

    private roomLine(status: StatusView): string {
        if (status.completed) {
            return 'Pipeline room: none — the run is complete';
        }
        if (!status.opened) {
            return `Pipeline room: none open — Run start not passed; ${this.model.title(status.room)} opens when it does`;
        }
        const mode = status.mode === null ? '' : ` · Mode: ${status.mode[0]?.toUpperCase()}${status.mode.slice(1)} · Slice: ${status.slice ?? 'none'}`;
        return `Pipeline room: ${this.model.title(status.room)}${mode}`;
    }

    // HK-FR-07-UNIT-TST-02 — trimmed from the table first (bottom up); then the run lines are cut, but never the first line.
    private capped(head: ReadonlyArray<string>, table: ReadonlyArray<string>): string {
        let text = head.join('\n');
        if (text.length > LIMIT) {
            const [first = '', ...rest] = head;
            return `${first}\n${rest.join('\n').slice(0, Math.max(0, LIMIT - first.length - 120))}\n… trimmed to fit the prompt; run 'pipeline status' for the rest.`;
        }
        const kept: Array<string> = [];
        for (const line of table) {
            if (text.length + line.length + 1 > LIMIT - 80) {
                break;
            }
            kept.push(line);
            text = `${text}\n${line}`;
        }
        const dropped = table.length - kept.length;
        return dropped === 0 ? text : `${text}\n… table trimmed (${dropped} more rows in the room brief).`;
    }
}
