import type { FrameworkRef } from './FrameworkRef.ts';

const ROW = /^\|\s*Framework ref\s*\|.*$/m;
const SEPARATOR = /^\|[\s|:-]+\|$/;

// DST-FR-09/10 — the `Framework ref` row of pipeline.profile §1, as text: read, written in place, or compared without it.
export const FrameworkRefRow = {
    read(profile: string): FrameworkRef | null {
        const row = ROW.exec(profile)?.[0] ?? '';
        const match = /`([^`]+)`\s*@\s*`([^`]+)`/.exec(row.split(' — ')[0] ?? '');
        if (match === null || match[0].includes('{{')) {
            return null;
        }
        return { repository: (match[1] ?? '').trim(), ref: (match[2] ?? '').trim() };
    },

    write(profile: string, repository: string, ref: string): string {
        const row = `| Framework ref | \`${repository}\` @ \`${ref}\` — what CI fetches; written by pipeline setup / upgrade |`;
        if (ROW.test(profile)) {
            return profile.replace(ROW, row);
        }
        const lines = profile.split('\n');
        const section = lines.findIndex((line) => /^## 1\.\s/.test(line));
        const separator = lines.findIndex((line, position) => position > section && SEPARATOR.test(line.trim()));
        if (section < 0 || separator < 0) {
            return `${profile.trimEnd()}\n\n## 1. Host inputs\n\n| Input | Value |\n|-------|-------|\n${row}\n`;
        }
        lines.splice(separator + 1, 0, row);
        return lines.join('\n');
    },

    // DST-FR-10 — an upgrade branch may change this row and nothing else in the profile.
    withoutRow(profile: string): string {
        return profile.split('\n').filter((line) => !ROW.test(line)).join('\n');
    },
};
