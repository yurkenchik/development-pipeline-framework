import type { FrameworkSource } from './ports/FrameworkSource.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { HostWiring } from './ports/HostWiring.ts';
import type { StateStore } from './ports/StateStore.ts';
import type { FrameworkLock } from '../domain/FrameworkLock.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';
import { UpgradeNotes } from '../domain/UpgradeNotes.ts';

export interface WiringResult {
    readonly repository: string;
    readonly lock: FrameworkLock;
    readonly already: boolean;
    readonly preview: string | null;
    readonly crossesMajor: boolean;
    readonly written: ReadonlyArray<string>;
    readonly installs: ReadonlyArray<{ readonly name: string; readonly ok: boolean; readonly detail: string }>;
    readonly ignored: ReadonlyArray<{ readonly path: string; readonly rule: string }>;
}

// DST-FR-09 / DST-FR-10 / DST-FR-15 / DST-FR-16 — `pipeline setup` and `pipeline upgrade`. Both copy from the version being
// pinned (fetched into the cache), never from the engine that happens to run the command.
export class WireFramework {
    private readonly store: StateStore;
    private readonly git: GitRepository;
    private readonly source: FrameworkSource;
    private readonly wiring: HostWiring;

    public constructor(store: StateStore, git: GitRepository, source: FrameworkSource, wiring: HostWiring) {
        this.store = store;
        this.git = git;
        this.source = source;
        this.wiring = wiring;
    }

    // DST-FR-09 — once per host.
    public setup(repository: string, ref: string): WiringResult {
        const existing = this.wiring.lock();
        if (existing !== null || this.wiring.hasShim()) {
            throw new PipelineRefusal('already-set-up', `already set up (${existing?.ref ?? 'the shim is there'}) — use 'pipeline upgrade <version | latest>'`);
        }
        const lock = this.source.resolve(repository, ref);
        return this.apply(repository, lock, null, false);
    }

    // DST-FR-10 (OP-D4) — on its own clean infra/ branch, no run on it.
    public upgrade(ref: string): WiringResult {
        const current = this.wiring.lock();
        const pin = this.wiring.pin();
        if (current === null || pin === null) {
            throw new PipelineRefusal('not-set-up', "no .pipeline/framework.lock or Framework ref — run 'pipeline setup <repository> <version | latest>' first");
        }
        const lock = this.source.resolve(pin.repository, ref);
        if (lock.ref === current.ref && lock.commit === current.commit) {
            return { repository: pin.repository, lock, already: true, preview: null, crossesMajor: false, written: [], installs: [], ignored: [] };
        }
        const branch = this.git.currentBranch();
        if (!branch.startsWith('infra/')) {
            throw new PipelineRefusal('upgrade-branch', `upgrade on its own infra/ branch (OP-D4) — e.g. git checkout -b infra/framework-${lock.ref}`);
        }
        if (this.store.load(branch) !== null) {
            throw new PipelineRefusal('upgrade-branch', `a pipeline run exists on ${branch} — upgrade on a branch of its own (OP-D4)`);
        }
        const dirty = this.git.uncommittedPaths().filter((path) => !path.startsWith('.pipeline/'));
        if (dirty.length > 0) {
            throw new PipelineRefusal('uncommitted-changes', `commit or stash first — an upgrade branch holds nothing else: ${dirty.join(', ')}`);
        }
        return this.apply(pin.repository, lock, current.ref, true);
    }

    private apply(repository: string, lock: FrameworkLock, from: string | null, upgrading: boolean): WiringResult {
        const folder = this.source.fetch(repository, lock);
        const preview = upgrading && from !== null ? UpgradeNotes.preview(from, lock.ref, this.source.notes(folder)) : null;
        const written = this.wiring.write(folder, repository, lock);
        const installs = this.wiring.install();
        return { repository, lock, already: false, preview: preview?.text ?? null, crossesMajor: preview?.crossesMajor ?? false, written, installs, ignored: this.wiring.ignored() };
    }
}
