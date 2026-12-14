import { FrameworkVersion } from './FrameworkVersion.ts';

// DST-FR-13 — the 7 sections of every versions/<version>.md, in order (the release ledger, OP-D8).
export const NOTES_SECTIONS: ReadonlyArray<string> = ['Summary', 'What changed', 'Why', 'How to apply', 'Where', 'Compatibility', 'Provenance'];

export interface ReleaseInput {
    readonly version: string;
    // versions/<version>.md, null when the file is missing.
    readonly notes: string | null;
    // versions/README.md.
    readonly index: string;
    // The framework's git tags (v-prefixed; anything that isn't a version is ignored).
    readonly released: ReadonlyArray<string>;
}

// DST-FR-14 — what a release must have before it is tagged. Commands (tests, tsc, generated files) are the tool's part.
export class ReleaseRules {
    public static problems(input: ReleaseInput): Array<string> {
        const version = FrameworkVersion.parse(input.version);
        if (version === null || input.version.startsWith('v')) {
            return [`'${input.version}' is not a version — use X.Y.Z (or X.Y.Z-rc.N)`];
        }
        const name = `versions/${version.toString()}.md`;
        const problems: Array<string> = [];
        const released = input.released.map((tag) => FrameworkVersion.parse(tag)).filter((item): item is FrameworkVersion => item !== null).sort((a, b) => b.compare(a));
        const newest = released[0];
        if (released.some((item) => item.compare(version) === 0)) {
            return [`${version.tag()} is already released — released versions never change`];
        }
        if (newest !== undefined && version.compare(newest) < 0) {
            problems.push(`${version.tag()} is not higher than ${newest.tag()}, the newest release`);
        }
        if (input.notes === null) {
            problems.push(`${name} is missing`);
        } else {
            problems.push(...ReleaseRules.notesProblems(name, version, input.notes, released));
        }
        if (!input.index.includes(`| [${version.tag()}](${version.toString()}.md) |`)) {
            problems.push(`versions/README.md has no row for ${version.tag()} (\`| [${version.tag()}](${version.toString()}.md) | … |\`)`);
        }
        return problems;
    }

    private static notesProblems(name: string, version: FrameworkVersion, notes: string, released: ReadonlyArray<FrameworkVersion>): Array<string> {
        const problems: Array<string> = [];
        const title = /^# (.+)$/m.exec(notes)?.[1]?.trim() ?? '';
        if (title !== version.tag()) {
            problems.push(`${name}: the title is '# ${title}', expected '# ${version.tag()}'`);
        }
        const headings = [...notes.matchAll(/^## (.+)$/gm)].map((match) => (match[1] ?? '').trim());
        const missing = NOTES_SECTIONS.find((section, position) => headings[position] !== section);
        if (missing !== undefined) {
            problems.push(`${name}: section '${missing}' is missing — the 7 sections are ${NOTES_SECTIONS.join(', ')} (in that order)`);
            return problems;
        }
        const bodies = notes.split(/^## .+$/m).slice(1).map((body) => body.trim());
        NOTES_SECTIONS.forEach((section, position) => {
            if ((bodies[position] ?? '').length === 0) {
                problems.push(`${name}: section '${section}' is empty`);
            }
        });
        const declared = /\*\*Bump:\*\*\s*(major|minor|patch|initial)\b/.exec(bodies[NOTES_SECTIONS.indexOf('Compatibility')] ?? '')?.[1];
        if (declared === undefined) {
            problems.push(`${name}: Compatibility has no \`**Bump:** major|minor|patch\` line`);
            return problems;
        }
        // The bump is measured from the newest full release; pre-releases of the same line don't move the baseline.
        const baseline = released.find((item) => !item.preRelease && item.compare(version) < 0);
        if (baseline === undefined) {
            if (declared !== 'initial') {
                problems.push(`Compatibility declares a ${declared} bump, but ${version.tag()} is the first release — declare \`**Bump:** initial\``);
            }
            return problems;
        }
        const actual = version.bumpFrom(baseline);
        if (actual !== null && declared !== actual) {
            problems.push(`Compatibility declares a ${declared} bump, but ${baseline.tag()} → ${version.tag()} is a ${actual} bump — fix the number or the declaration`);
        }
        return problems;
    }
}
