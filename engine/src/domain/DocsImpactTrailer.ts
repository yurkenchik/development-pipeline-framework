// CI-FR-09 (OP-C8, DM-03) — a commit touching test or production paths ends with `Docs-Impact: <fragment>[, …]`
// or `Docs-Impact: none — <reason>`. Shape only (OP-V2): what is named is not checked against what changed.
const TRAILER = /^Docs-Impact:\s*(.*)$/;
const NONE = /^none(?:\s*[—–-]\s*(.*))?$/i;
const FRAGMENT = /^(?:[\w./-]+\.md|adr\/[\w./-]+)$/;

export class DocsImpactTrailer {
    public problem(message: string): string | null {
        const paragraphs = message.trim().split(/\n\s*\n/);
        const last = paragraphs.length > 1 ? (paragraphs[paragraphs.length - 1] ?? '') : '';
        const value = last.split('\n').map((line) => TRAILER.exec(line.trim())?.[1]).find((found) => found !== undefined);
        if (value === undefined) {
            return 'no Docs-Impact trailer (Docs-Impact: <fragment>[, …] or Docs-Impact: none — <reason>)';
        }
        const none = NONE.exec(value.trim());
        if (none !== null) {
            return (none[1] ?? '').trim().length === 0 ? 'Docs-Impact: none needs a reason (none — <reason>)' : null;
        }
        const named = value.split(',').map((item) => item.trim()).filter((item) => item.length > 0);
        const wrong = named.filter((item) => !FRAGMENT.test(item));
        if (named.length === 0 || wrong.length > 0) {
            return `Docs-Impact names something that is not a fragment: ${wrong.join(', ') || '(empty)'}`;
        }
        return null;
    }
}
