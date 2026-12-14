// HK-FR-05 — "what did this Bash command write that the room refuses?" Returns the report for the agent, or null.
export type ShellWatcher = (cwd: string, toolUseId: string, command: string) => string | null;
