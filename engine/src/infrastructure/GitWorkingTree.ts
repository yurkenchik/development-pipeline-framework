import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { TreeSnapshot } from '../application/ports/TreeSnapshot.ts';
import type { WorkingTree } from '../application/ports/WorkingTree.ts';

// HK-FR-05 — every file git reports as differing from HEAD (untracked files included), plus everything under
// .pipeline/ (which a host may git-ignore), each with a content hash. A clean file has no entry; a deleted one is 'missing'.
export class GitWorkingTree implements WorkingTree {
    private readonly root: string;

    public constructor(root: string) {
        this.root = root;
    }

    public snapshot(): TreeSnapshot {
        const snapshot: Record<string, string> = {};
        for (const path of [...this.changedFiles(), ...this.pipelineFiles(join(this.root, '.pipeline'))]) {
            snapshot[path] = this.signature(path);
        }
        return snapshot;
    }

    public matchesHead(path: string): boolean {
        const full = join(this.root, path);
        const atHead = this.git(['rev-parse', '--verify', '--quiet', `HEAD:${path}`]);
        if (!existsSync(full) && !this.isLink(full)) {
            return atHead === null;
        }
        if (atHead === null || lstatSync(full).isDirectory()) {
            return false;
        }
        return this.git(['hash-object', '--', path]) === atHead;
    }

    private git(args: ReadonlyArray<string>): string | null {
        try {
            return execFileSync('git', args, { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        } catch {
            return null;
        }
    }

    private changedFiles(): Array<string> {
        const output = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: this.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        const entries = output.split('\0');
        const paths: Array<string> = [];
        for (let index = 0; index < entries.length; index += 1) {
            const entry = entries[index] as string;
            if (entry.length < 4) {
                continue;
            }
            paths.push(entry.slice(3));
            if (entry[0] === 'R' || entry[0] === 'C') {
                paths.push(entries[index + 1] as string);
                index += 1;
            }
        }
        return paths;
    }

    private pipelineFiles(folder: string): Array<string> {
        if (!existsSync(folder)) {
            return [];
        }
        const found: Array<string> = [];
        for (const entry of readdirSync(folder, { withFileTypes: true })) {
            const full = join(folder, entry.name);
            if (entry.isDirectory()) {
                found.push(...this.pipelineFiles(full));
            } else {
                found.push(relative(this.root, full).replaceAll('\\', '/'));
            }
        }
        return found;
    }

    private signature(path: string): string {
        const full = join(this.root, path);
        if (!existsSync(full) && !this.isLink(full)) {
            return 'missing';
        }
        const stat = lstatSync(full);
        if (stat.isSymbolicLink()) {
            return `link:${readlinkSync(full)}`;
        }
        if (stat.isDirectory()) {
            return 'directory';
        }
        return createHash('sha1').update(readFileSync(full)).digest('hex');
    }

    private isLink(full: string): boolean {
        try {
            return lstatSync(full).isSymbolicLink();
        } catch {
            return false;
        }
    }
}
