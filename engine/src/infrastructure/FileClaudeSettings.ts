import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SettingsFile } from '../application/ports/SettingsFile.ts';
import { PipelineRefusal } from '../domain/PipelineRefusal.ts';

// HK-FR-09 — <host>/.claude/<name>. A file that isn't a JSON object is refused, never overwritten.
export class FileClaudeSettings implements SettingsFile {
    public readonly name: string;
    private readonly path: string;

    public constructor(hostRoot: string, name: 'settings.json' | 'settings.local.json') {
        this.name = `.claude/${name}`;
        this.path = join(hostRoot, '.claude', name);
    }

    public read(): Record<string, unknown> | null {
        if (!existsSync(this.path)) {
            return null;
        }
        let parsed: unknown;
        try {
            parsed = JSON.parse(readFileSync(this.path, 'utf8'));
        } catch (error: unknown) {
            throw new PipelineRefusal('invalid-settings', `${this.name} is not valid JSON (${(error as Error).message}) — fix it by hand; it was not changed.`);
        }
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
            throw new PipelineRefusal('invalid-settings', `${this.name} is not a JSON object — fix it by hand; it was not changed.`);
        }
        return parsed as Record<string, unknown>;
    }

    public write(settings: Record<string, unknown>): void {
        mkdirSync(join(this.path, '..'), { recursive: true });
        const temporary = `${this.path}.pipeline-tmp`;
        writeFileSync(temporary, `${JSON.stringify(settings, null, 2)}\n`);
        renameSync(temporary, this.path);
    }
}
