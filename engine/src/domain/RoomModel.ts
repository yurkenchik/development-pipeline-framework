import type { BranchType } from './BranchType.ts';
import type { BranchTypeDefinition } from './BranchTypeDefinition.ts';
import type { FragmentsDefinition } from './FragmentsDefinition.ts';
import type { RoomApproval } from './RoomApproval.ts';
import type { RoomDefinition } from './RoomDefinition.ts';
import type { RoomId } from './RoomId.ts';
import type { RoomModelData } from './RoomModelData.ts';
import type { TestingMode } from './TestingMode.ts';
import type { WriteRule } from './WriteRule.ts';
import { PipelineRefusal } from './PipelineRefusal.ts';

const SUPPORTED_SCHEMA_VERSION = 1;
const TESTING_MODES: ReadonlyArray<TestingMode> = ['blue', 'red', 'green', 'alignment'];

// ENG-FR-03 — the room model, validated once; the engine hard-codes no room, ladder or branch type outside rooms.json.
export class RoomModel {
    private readonly data: RoomModelData;

    public constructor(data: RoomModelData) {
        RoomModel.validate(data);
        this.data = data;
    }

    public roomIds(): ReadonlyArray<RoomId> {
        return Object.keys(this.data.rooms) as Array<RoomId>;
    }

    public hasRoom(candidate: string): candidate is RoomId {
        return Object.hasOwn(this.data.rooms, candidate);
    }

    public title(room: RoomId): string {
        return this.room(room).title;
    }

    public gateName(room: RoomId): string {
        return this.room(room).gate;
    }

    public isPass(room: RoomId): boolean {
        return this.room(room).kind === 'pass';
    }

    public hasModes(room: RoomId): boolean {
        return (this.room(room).modes ?? []).length > 0;
    }

    public defaultMode(room: RoomId): TestingMode | null {
        return this.room(room).defaultMode ?? null;
    }

    // ENG-FR-01 — the documentation pass runs in full after the room named in passes.documentation.fullAfter.
    public documentationIsFullAfter(room: RoomId): boolean {
        const documentation = this.data.passes['documentation'] as { fullAfter?: string } | undefined;
        return documentation?.fullAfter === room;
    }

    // ENG-FR-01 — prefix → branch type; main / development and unknown prefixes are refused.
    public branchTypeOf(branch: string): BranchType {
        if (this.data.protectedBranches.includes(branch)) {
            throw new PipelineRefusal('protected-branch', `No pipeline run on '${branch}': runs live on work branches only (${this.allowedPrefixes()}).`);
        }
        for (const [type, definition] of this.branchTypeEntries()) {
            if (branch.startsWith(definition.prefix) && branch.length > definition.prefix.length) {
                return type;
            }
        }
        throw new PipelineRefusal('unknown-branch-type', `Branch '${branch}' has no known type. Allowed prefixes: ${this.allowedPrefixes()}.`);
    }

    public ladderOf(type: BranchType): ReadonlyArray<RoomId> {
        return this.data.branchTypes[type].ladder;
    }

    public entryModeOf(type: BranchType): TestingMode | null {
        return this.data.branchTypes[type].entryMode;
    }

    // ENG-FR-09 — the write-table row for a room, or for a Testing mode ("testing:<mode>").
    public writeRuleFor(room: RoomId, mode: TestingMode | null): WriteRule {
        const key = this.hasModes(room) ? `${room}:${mode ?? this.defaultMode(room) ?? 'blue'}` : room;
        const rule = this.data.writeTable[key];
        if (rule === undefined) {
            throw new PipelineRefusal('invalid-room-model', `rooms.json writeTable has no row '${key}'.`);
        }
        return rule;
    }

    public fragments(): FragmentsDefinition {
        return this.data.fragments;
    }

    // VAL-FR-05 · DM-05 — the fragments a room must leave (Milestone 4 CONSTRAINTS §2); 'A|B' = either.
    public dueFragments(room: RoomId): ReadonlyArray<string> {
        const due = this.data.fragments.due?.[room];
        return Array.isArray(due) ? due : [];
    }

    public alwaysWritablePaths(): ReadonlyArray<string> {
        return this.data.alwaysWritable.paths;
    }

    public neverWritableGlobs(): ReadonlyArray<string> {
        return this.data.neverWritable.globs;
    }

    // HK-FR-06 — the room brief's path, relative to the framework root; a pass has none.
    public briefPath(room: RoomId): string | null {
        return this.room(room).brief;
    }

    public evidenceStage(room: RoomId): string {
        return this.room(room).evidenceStage;
    }

    // ENG-FR-20 — what the human approves in the room; null when the room has no approval.
    public approvalOf(room: RoomId): RoomApproval | null {
        return this.room(room).approval ?? null;
    }

    public approvalRooms(): ReadonlyArray<string> {
        return this.roomIds().filter((room) => this.approvalOf(room) !== null).map((room) => this.title(room));
    }

    public productionWritesAllowed(type: BranchType): boolean {
        return this.data.branchTypes[type].productionWrites ?? true;
    }

    // ENG-FR-12 — the milestone a room's gate checks, and the evidence / attestation folder of a milestone.
    public milestoneOf(room: RoomId): number {
        return this.room(room).milestone;
    }

    public stageOfMilestone(milestone: number): string {
        const holders = [...Object.values(this.data.rooms), ...Object.values(this.data.passes)] as Array<{ milestone?: number; evidenceStage?: string }>;
        const holder = holders.find((entry) => entry.milestone === milestone && typeof entry.evidenceStage === 'string');
        if (holder === undefined) {
            throw new PipelineRefusal('invalid-room-model', `rooms.json has no evidenceStage for milestone ${milestone}.`);
        }
        return holder.evidenceStage as string;
    }

    public passGate(pass: 'documentation' | 'runStart'): { readonly gate: string; readonly milestone: number; readonly title: string } {
        return this.data.passes[pass] as { gate: string; milestone: number; title: string };
    }

    private room(room: RoomId): RoomDefinition {
        return this.data.rooms[room];
    }

    private branchTypeEntries(): Array<[BranchType, BranchTypeDefinition]> {
        return Object.entries(this.data.branchTypes) as Array<[BranchType, BranchTypeDefinition]>;
    }

    private allowedPrefixes(): string {
        return this.branchTypeEntries().map(([, definition]) => definition.prefix).join(', ');
    }

    private static validate(data: RoomModelData): void {
        const fail = (detail: string): never => {
            throw new PipelineRefusal('invalid-room-model', `rooms.json is invalid: ${detail}`);
        };
        if (data.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
            fail(`schemaVersion ${String(data.schemaVersion)} is not supported (expected ${SUPPORTED_SCHEMA_VERSION})`);
        }
        const rooms = Object.keys(data.rooms ?? {});
        if (!rooms.includes('final')) {
            fail("no 'final' pass");
        }
        for (const [id, room] of Object.entries(data.rooms)) {
            for (const mode of room.modes ?? []) {
                if (!TESTING_MODES.includes(mode)) {
                    fail(`room '${id}' has unknown mode '${mode}'`);
                }
            }
        }
        for (const [id, room] of Object.entries(data.rooms)) {
            if (typeof room.evidenceStage !== 'string' || room.evidenceStage.length === 0) {
                fail(`room '${id}' has no evidenceStage`);
            }
            const keys = (room.modes ?? []).length > 0 ? (room.modes ?? []).map((mode) => `${id}:${mode}`) : [id];
            for (const key of keys) {
                if (data.writeTable?.[key] === undefined) {
                    fail(`writeTable has no row '${key}'`);
                }
            }
        }
        if (data.fragments?.owners === undefined || data.neverWritable?.globs === undefined || data.alwaysWritable?.paths === undefined) {
            fail('fragments, alwaysWritable and neverWritable are required');
        }
        for (const [type, definition] of Object.entries(data.branchTypes ?? {})) {
            const ladder = definition.ladder ?? [];
            if (ladder.length === 0 || ladder[ladder.length - 1] !== 'final') {
                fail(`branch type '${type}' ladder must end at 'final'`);
            }
            for (const room of ladder) {
                if (!rooms.includes(room)) {
                    fail(`branch type '${type}' ladder names unknown room '${room}'`);
                }
            }
            if (definition.entryMode !== null && !TESTING_MODES.includes(definition.entryMode)) {
                fail(`branch type '${type}' has unknown entry mode '${String(definition.entryMode)}'`);
            }
        }
    }
}
