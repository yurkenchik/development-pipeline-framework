import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// One JSON object per file, keyed by constraint ID; written atomically.
export class JsonRecordFile<T> {
    private readonly path: string;

    public constructor(path: string) {
        this.path = path;
    }

    public get(key: string): T | null {
        if (!existsSync(this.path)) {
            return null;
        }
        const all = JSON.parse(readFileSync(this.path, 'utf8')) as Record<string, T>;
        return all[key] ?? null;
    }

    public put(key: string, value: T): void {
        const all = existsSync(this.path) ? JSON.parse(readFileSync(this.path, 'utf8')) as Record<string, T> : {};
        all[key] = value;
        mkdirSync(dirname(this.path), { recursive: true });
        const temporary = `${this.path}.${process.pid}.tmp`;
        writeFileSync(temporary, `${JSON.stringify(all, null, 2)}\n`);
        renameSync(temporary, this.path);
    }
}
