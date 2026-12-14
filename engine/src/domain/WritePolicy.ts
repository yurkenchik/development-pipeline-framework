import { posix } from 'node:path';
import type { HostProfile } from './HostProfile.ts';
import type { RoomId } from './RoomId.ts';
import type { RoomModel } from './RoomModel.ts';
import type { WriteCategory } from './WriteCategory.ts';
import type { WriteContext } from './WriteContext.ts';
import type { WriteDecision } from './WriteDecision.ts';
import { GlobPattern } from './GlobPattern.ts';

// ENG-FR-09 / ENG-FR-10 — "may this path be written now?", decided from ROOMS.md §2 as encoded in rooms.json.
// Order: outside the host → never-writable → completed run → always-writable → evidence → docs fragments → test → production → other.
// Reading is never asked (FW-DEC-03).
export class WritePolicy {
    private readonly model: RoomModel;
    private readonly docsHome: string | null;
    private readonly testGlobs: ReadonlyArray<GlobPattern>;
    private readonly productionGlobs: ReadonlyArray<GlobPattern>;
    private readonly neverWritable: ReadonlyArray<GlobPattern>;

    public constructor(model: RoomModel, profile: HostProfile) {
        this.model = model;
        this.docsHome = profile.docsHome === null ? null : posix.normalize(profile.docsHome).replace(/\/+$/, '');
        this.testGlobs = profile.testGlobs.map((glob) => new GlobPattern(glob));
        this.productionGlobs = profile.productionGlobs.map((glob) => new GlobPattern(glob));
        this.neverWritable = model.neverWritableGlobs().map((glob) => new GlobPattern(glob));
    }

    // `path` is relative to the host root, with forward slashes.
    public decide(context: WriteContext, rawPath: string): WriteDecision {
        const path = posix.normalize(rawPath.replaceAll('\\', '/'));
        if (path === '..' || path.startsWith('../') || posix.isAbsolute(path)) {
            return this.decision(path, true, 'outside-host', 'outside the host repository — not the pipeline’s to refuse');
        }
        if (this.neverWritable.some((glob) => glob.matches(path))) {
            return this.decision(path, false, 'never-writable', 'pipeline state, attestations, run records and gate reports are written by the engine or the human only');
        }
        if (context.completed) {
            return this.decision(path, false, 'run-complete', 'the run on this branch is complete');
        }
        if (!context.opened) {
            return this.beforeRunStart(context, path);
        }
        if (this.model.alwaysWritablePaths().includes(path)) {
            return this.decision(path, true, 'always-writable', `${path} is writable in every room (a change re-runs RunStart)`);
        }
        if (path.startsWith('.pipeline/')) {
            return this.evidence(context, path);
        }
        if (this.docsHome !== null && (path === this.docsHome || path.startsWith(`${this.docsHome}/`))) {
            return this.documentation(context, path);
        }
        return this.code(context, path);
    }

    // ENG-FR-15 — no room is open until RunStart passes: only the profile and the run-start evidence are writable.
    private beforeRunStart(context: WriteContext, path: string): WriteDecision {
        if (this.model.alwaysWritablePaths().includes(path)) {
            return this.decision(path, true, 'always-writable', `${path} is writable before RunStart passes — fixing it is how the run opens`);
        }
        const own = `.pipeline/evidence/${context.branchSlug}/${this.model.stageOfMilestone(this.model.passGate('runStart').milestone)}/`;
        if (path.startsWith(own)) {
            return this.decision(path, true, 'evidence', 'run-start evidence');
        }
        return this.decision(path, false, 'run-not-open', "ValidationRun::RunStart hasn't passed — no room is open yet");
    }

    private evidence(context: WriteContext, path: string): WriteDecision {
        const own = `.pipeline/evidence/${context.branchSlug}/${this.model.evidenceStage(context.room)}/`;
        if (path.startsWith(own)) {
            return this.decision(path, true, 'evidence', `${this.model.title(context.room)}'s own evidence folder`);
        }
        // VAL-FR-05 · DM-06 — the documentation pass runs after every room, so its evidence (reconciliation.md) is writable in every room.
        const documentationPass = `.pipeline/evidence/${context.branchSlug}/${this.model.stageOfMilestone(this.model.passGate('documentation').milestone)}/`;
        if (path.startsWith(documentationPass)) {
            return this.decision(path, true, 'evidence', 'the documentation pass’s evidence folder — the pass runs after every room');
        }
        return this.decision(path, false, 'never-writable', `only ${own} is writable in ${this.model.title(context.room)}`);
    }

    private documentation(context: WriteContext, path: string): WriteDecision {
        const fragments = this.model.fragments();
        const name = posix.basename(path);
        if (fragments.alwaysWritable.includes(name)) {
            return this.decision(path, true, 'always-writable', `${name} is writable in every room`);
        }
        const key = path.split('/').includes('adr') ? 'adr/' : name;
        const owners = fragments.owners[key];
        if (owners === undefined) {
            return this.byRule(context, path, 'other', 'not a fragment any room owns');
        }
        if (owners.includes(context.room)) {
            return this.decision(path, true, 'fragment', `${key} is written in ${this.model.title(context.room)}`);
        }
        const exception = fragments.exceptions.find((entry) => entry.fragment === key && entry.room === context.room);
        if (exception !== undefined) {
            return this.decision(path, true, 'fragment', `${key} in ${this.model.title(context.room)}: ${exception.note}`);
        }
        const order = this.model.roomIds();
        const current = order.indexOf(context.room);
        const earlier = owners.every((owner) => order.indexOf(owner) < current);
        const ownerTitles = owners.map((owner) => this.model.title(owner)).join(' / ');
        if (earlier) {
            const escape = owners.find((owner) => context.ladder.includes(owner));
            const how = escape === undefined ? 'its room is not part of this run' : `change it through an Escape to ${this.model.title(escape)}`;
            return this.decision(path, false, 'fragment', `${key} belongs to ${ownerTitles} and is frozen in ${this.model.title(context.room)} — ${how}`);
        }
        return this.decision(path, false, 'fragment', `${key} belongs to ${ownerTitles}, which is not open yet — park the idea for it`);
    }

    private code(context: WriteContext, path: string): WriteDecision {
        if (this.testGlobs.some((glob) => glob.matches(path))) {
            return this.byRule(context, path, 'test', 'a test path');
        }
        if (this.productionGlobs.some((glob) => glob.matches(path))) {
            if (!this.model.productionWritesAllowed(context.branchType)) {
                return this.decision(path, false, 'production', `a ${context.branchType}/ branch never writes production paths`);
            }
            return this.byRule(context, path, 'production', 'a production path');
        }
        return this.byRule(context, path, 'other', 'neither a test nor a production path');
    }

    private byRule(context: WriteContext, path: string, category: 'test' | 'production' | 'other', what: string): WriteDecision {
        const rule = this.model.writeRuleFor(context.room, context.mode);
        const where = this.where(context.room, context);
        if (rule[category]) {
            const note = rule.note === undefined || category === 'test' ? '' : ` — ${rule.note}`;
            return this.decision(path, true, category, `${what}, writable in ${where}${note}`);
        }
        const greenTest = context.room === 'testing' && context.mode === 'green' && category === 'test';
        const why = greenTest ? ' — any change to a test of the slice sends it back to Blue (FW-DEC-15)' : '';
        return this.decision(path, false, category, `${what}, refused in ${where}${why}`);
    }

    private where(room: RoomId, context: WriteContext): string {
        const mode = context.mode === null ? '' : ` · ${context.mode[0]?.toUpperCase()}${context.mode.slice(1)}`;
        return `${this.model.title(room)}${mode}`;
    }

    private decision(path: string, allowed: boolean, category: WriteCategory, reason: string): WriteDecision {
        return { path, allowed, category, reason };
    }
}
