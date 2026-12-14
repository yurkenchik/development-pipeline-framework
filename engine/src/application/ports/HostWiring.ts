import type { FrameworkLock } from '../../domain/FrameworkLock.ts';
import type { FrameworkRef } from '../../domain/FrameworkRef.ts';

// DST-FR-09/10 — the host files setup and upgrade write, and the two installs they run through the new shim.
export interface HostWiring {
    hasShim(): boolean;
    lock(): FrameworkLock | null;
    pin(): FrameworkRef | null;
    // Shim, lock, profile row (profile from the template when absent), skills, registry snapshot — all from frameworkDir.
    write(frameworkDir: string, repository: string, lock: FrameworkLock): ReadonlyArray<string>;
    // `hooks install` and `githooks install`, through the shim just written: one line per install.
    install(): ReadonlyArray<{ readonly name: string; readonly ok: boolean; readonly detail: string }>;
    // DST-FR-09 — wiring files that .gitignore hides (they must be committed), with the rule that hides each.
    ignored(): ReadonlyArray<{ readonly path: string; readonly rule: string }>;
}
