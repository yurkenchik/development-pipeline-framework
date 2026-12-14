// DST-FR-13 / DST-FR-14 — a well-formed version notes file and ledger index, for the release tests.
export function notes(version: string, bump: string, overrides: Record<string, string> = {}): string {
    const sections: Record<string, string> = {
        'Summary': 'Adds the release ledger.',
        'What changed': '- `versions/` ledger.',
        'Why': 'Hosts need to know what a version promises.',
        'How to apply': '`pipeline upgrade v' + version + '`.',
        'Where': '`versions/`, `RELEASE-PIPELINE.md`.',
        'Compatibility': `**Bump:** ${bump} — no verdict changes.`,
        'Provenance': 'Owner-approved 2026-12-14 (OP-D8).',
        ...overrides,
    };
    return [`# v${version}`, '', ...Object.entries(sections).flatMap(([title, body]) => [`## ${title}`, '', body, ''])].join('\n');
}

export function index(...versions: Array<string>): string {
    return ['# Versions', '', '| Version | Date | Bump | Summary |', '|---------|------|------|---------|', ...versions.map((version) => `| [v${version}](${version}.md) | 2026-12-14 | minor | x |`)].join('\n');
}
