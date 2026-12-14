// VAL-FR-04 — the text under one `## ` heading (or the preamble, title ''), with the heading's 1-based line.
export interface MarkdownSection {
    readonly title: string;
    readonly line: number;
    readonly lines: ReadonlyArray<{ readonly line: number; readonly text: string }>;
}
