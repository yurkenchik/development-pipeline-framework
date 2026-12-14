import type { GateRunner } from '../../src/application/ports/GateRunner.ts';
import type { GateOutcome } from '../../src/domain/GateOutcome.ts';
import type { RoomId } from '../../src/domain/RoomId.ts';
import type { RunSnapshot } from '../../src/domain/RunSnapshot.ts';
import type { Verdict } from '../../src/domain/Verdict.ts';

// Test double for the GateRunner port — every gate passes unless the test scripts another verdict.
// Keys: "<room>:gate" or "<room>:documentation".
export class ScriptedGateRunner implements GateRunner {
    private readonly verdicts: Map<string, Verdict> = new Map();
    private readonly open: Map<string, ReadonlyArray<string>> = new Map();
    public readonly calls: Array<string> = [];

    public script(key: string, verdict: Verdict): void {
        this.verdicts.set(key, verdict);
    }

    public openItems(key: string, ids: ReadonlyArray<string>): void {
        this.open.set(key, ids);
    }

    public runRunStart(run: RunSnapshot): GateOutcome {
        return this.outcome('runStart', run.room, 'run start');
    }

    public runGate(_run: RunSnapshot, room: RoomId): GateOutcome {
        return this.outcome(`${room}:gate`, room, `gate of ${room}`);
    }

    public runDocumentationPass(_run: RunSnapshot, room: RoomId, full: boolean): GateOutcome {
        return this.outcome(`${room}:documentation`, room, full ? 'full documentation pass' : `documentation pass for ${room}`);
    }

    private outcome(key: string, room: RoomId, summary: string): GateOutcome {
        this.calls.push(key);
        const verdict = this.verdicts.get(key) ?? 'GatePassed';
        return { gate: key, room, verdict, summary, openItems: this.open.get(key) ?? [] };
    }
}
