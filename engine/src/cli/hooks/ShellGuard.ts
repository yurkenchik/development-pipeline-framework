// HK-FR-04 — "may the agent run this Bash command?" Returns the refusal, or null (the before-snapshot is then taken).
export type ShellGuard = (cwd: string, toolUseId: string, command: string) => string | null;
