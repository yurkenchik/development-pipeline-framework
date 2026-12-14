import type { HookSettings } from '../domain/HookSettings.ts';
import type { SettingsFile } from './ports/SettingsFile.ts';

// HK-FR-09 — `pipeline hooks install [--check]`: the four hook entries in the host's .claude/settings.json.
export class InstallHooks {
    private readonly shared: SettingsFile;
    private readonly local: SettingsFile;
    private readonly settings: HookSettings;

    public constructor(shared: SettingsFile, local: SettingsFile, settings: HookSettings) {
        this.shared = shared;
        this.local = local;
        this.settings = settings;
    }

    // true when the file changed; false when the entries were already in place.
    public install(): boolean {
        const current = this.shared.read() ?? {};
        const merged = this.settings.merge(current);
        if (JSON.stringify(merged) === JSON.stringify(current)) {
            return false;
        }
        this.shared.write(merged);
        return true;
    }

    public check(): ReadonlyArray<string> {
        return this.settings.problems(this.shared.read() ?? {}, this.local.read());
    }
}
