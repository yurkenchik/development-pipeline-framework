import { FrameworkVersion } from './FrameworkVersion.ts';

export interface VersionNotes {
    readonly version: string;
    readonly notes: string | null;
}

export interface UpgradePreview {
    readonly text: string;
    readonly crossesMajor: boolean;
}

function section(notes: string, title: string): string {
    const match = new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(notes);
    return (match?.[1] ?? '').split('\n').map((line) => line.trim()).filter((line) => line.length > 0).join(' ');
}

// DST-FR-16 — before an upgrade writes anything: How to apply and Compatibility of every version passed over, oldest first.
// Pre-releases on the way are left out (only the target may be one); a pin by commit has no range, so every version up to the target shows.
export const UpgradeNotes = {
    preview(from: string, to: string, all: ReadonlyArray<VersionNotes>): UpgradePreview {
        const start = FrameworkVersion.parse(from);
        const end = FrameworkVersion.parse(to);
        if (end === null) {
            return { text: `${from} → ${to}: pinned by commit — no version notes to show.`, crossesMajor: false };
        }
        const passed = all
            .map((entry) => ({ entry, version: FrameworkVersion.parse(entry.version) }))
            .filter((item): item is { entry: VersionNotes; version: FrameworkVersion } => item.version !== null)
            .filter(({ version }) => version.compare(end) <= 0 && (start === null || version.compare(start) > 0))
            .filter(({ version }) => !version.preRelease || version.compare(end) === 0)
            .sort((a, b) => a.version.compare(b.version));
        const blocks = passed.map(({ entry, version }) => {
            if (entry.notes === null) {
                return `### ${version.tag()} · no notes file`;
            }
            const bump = /\*\*Bump:\*\*\s*(major|minor|patch|initial)/.exec(entry.notes)?.[1] ?? 'unknown';
            return `### ${version.tag()} · ${bump}\n\nHow to apply: ${section(entry.notes, 'How to apply')}\nCompatibility: ${section(entry.notes, 'Compatibility')}`;
        });
        const majors = passed.filter(({ entry }) => entry.notes !== null && /\*\*Bump:\*\*\s*major/.test(entry.notes)).length;
        const head = `${start?.tag() ?? from} → ${end.tag()} — ${passed.length} version${passed.length === 1 ? '' : 's'}, ${majors} major`;
        return { text: [head, ...blocks].join('\n\n'), crossesMajor: start !== null && end.major > start.major };
    },
};
