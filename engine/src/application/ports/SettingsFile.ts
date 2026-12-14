// HK-FR-09 — one Claude Code settings file of the host; null when it does not exist.
export interface SettingsFile {
    readonly name: string;
    read(): Record<string, unknown> | null;
    write(settings: Record<string, unknown>): void;
}
