import { FrameworkVersion } from './FrameworkVersion.ts';

// DST-FR-17 — one released version as the notice needs it: its number, declared bump and one-line summary.
export interface Release {
    readonly version: string;
    readonly bump: string;
    readonly summary: string;
}

// DST-FR-17 (OP-D10) — what a host on `current` is told about newer full releases; null when there is nothing to say.
export const VersionNotice = {
    compose(current: string, releases: ReadonlyArray<Release>): string | null {
        const pinned = FrameworkVersion.parse(current);
        if (pinned === null) {
            return null;
        }
        const newer = releases
            .map((release) => ({ release, version: FrameworkVersion.parse(release.version) }))
            .filter((item): item is { release: Release; version: FrameworkVersion } => item.version !== null && !item.version.preRelease && item.version.compare(pinned) > 0)
            .sort((a, b) => a.version.compare(b.version));
        const newest = newer.at(-1);
        if (newest === undefined) {
            return null;
        }
        const breaking = newer.filter(({ release }) => release.bump === 'major').length;
        const count = `${newer.length} newer release${newer.length === 1 ? '' : 's'}${breaking > 0 ? `, ${breaking} breaking` : ''}`;
        return [
            `Framework ${newest.version.tag()} is available (you're on ${pinned.tag()}; ${count}) — run 'pipeline upgrade latest' on an infra/ branch.`,
            ...newer.map(({ release, version }) => `  ${version.tag()} · ${release.bump} — ${release.summary}`),
        ].join('\n');
    },
};
