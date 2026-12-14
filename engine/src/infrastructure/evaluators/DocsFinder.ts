import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Finds documentation fragments by file name under the profile's docs home.
export class DocsFinder {
    public find(hostRoot: string, docsHome: string | null, fileName: string): Array<string> {
        if (docsHome === null) {
            return [];
        }
        const start = join(hostRoot, docsHome);
        return existsSync(start) ? this.walk(start).filter((path) => path.endsWith(`/${fileName}`)) : [];
    }

    public latestChange(paths: ReadonlyArray<string>): number {
        return Math.max(0, ...paths.map((path) => statSync(path).mtimeMs));
    }

    private walk(directory: string): Array<string> {
        return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
            const path = join(directory, entry.name);
            if (entry.isDirectory()) {
                return entry.name === 'node_modules' || entry.name.startsWith('.') ? [] : this.walk(path);
            }
            return [path];
        });
    }
}
