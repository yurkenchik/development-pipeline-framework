// HK-FR-06 / HK-FR-07 — the engine call behind a context hook: the text for the host the harness runs in.
export type ContextSource = (cwd: string) => string;
