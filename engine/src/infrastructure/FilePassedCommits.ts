import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { PassedCommits } from '../application/ports/PassedCommits.ts';

// CI-FR-07 (OP-C3) — `pipeline ci --cache <file>`: the commits already green, kept by the CI between runs of a pull request.
export class FilePassedCommits implements PassedCommits {
    private readonly path: string;
    private readonly keys: Set<string>;

    public constructor(path: string) {
        this.path = path;
        this.keys = new Set(existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as Array<string> : []);
    }

    public has(sha: string, command: string): boolean {
        return this.keys.has(this.key(sha, command));
    }

    public add(sha: string, command: string): void {
        this.keys.add(this.key(sha, command));
        mkdirSync(dirname(this.path), { recursive: true });
        writeFileSync(this.path, `${JSON.stringify([...this.keys].sort(), null, 2)}\n`);
    }

    private key(sha: string, command: string): string {
        return `${sha} ${command}`;
    }
}
