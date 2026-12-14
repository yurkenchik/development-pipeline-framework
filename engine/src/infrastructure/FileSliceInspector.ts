import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SliceInspector } from '../application/ports/SliceInspector.ts';
import type { CoverageScan } from '../domain/CoverageScan.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import { GlobPattern } from '../domain/GlobPattern.ts';
import { TraceScanner } from './TraceScanner.ts';
import { DocsFinder } from './evaluators/DocsFinder.ts';

// ENG-FR-10 / ENG-FR-16 / ENG-FR-17 — hashes what the engine compares between captures. Files come from git
// (tracked + untracked, ignored excluded), so build output and dependencies never count.
export class FileSliceInspector implements SliceInspector {
    private readonly root: string;
    private readonly profile: PipelineProfile;
    private readonly docs = new DocsFinder();

    public constructor(hostRoot: string, profile: PipelineProfile) {
        this.root = hostRoot;
        this.profile = profile;
    }

    public testFilesHash(sliceId: string): string {
        const globs = this.profile.testGlobs.map((glob) => new GlobPattern(glob));
        const hash = createHash('sha256');
        for (const path of this.files().filter((file) => globs.some((glob) => glob.matches(file))).sort()) {
            const content = readFileSync(join(this.root, path), 'utf8');
            if (content.includes(sliceId)) {
                hash.update(path).update('\0').update(content).update('\0');
            }
        }
        return hash.digest('hex');
    }

    // The block from "### <ID>:" to the next heading, in any REQUIREMENTS.md under the docs home.
    public requirementHash(sliceId: string): string | null {
        for (const path of this.docs.find(this.root, this.profile.docsHome, 'REQUIREMENTS.md')) {
            const lines = readFileSync(path, 'utf8').split('\n');
            const start = lines.findIndex((line) => line.startsWith(`### ${sliceId}:`));
            if (start >= 0) {
                const end = lines.findIndex((line, index) => index > start && /^#{2,3} /.test(line));
                return createHash('sha256').update(lines.slice(start, end < 0 ? undefined : end).join('\n')).digest('hex');
            }
        }
        return null;
    }

    public reproImpossible(branchSlug: string): boolean {
        return existsSync(join(this.root, '.pipeline', 'attestations', branchSlug, 'testing', 'repro-impossible.md'));
    }

    // VAL-FR-08 — the requirement ↔ test ↔ code trace (TraceScanner).
    public coverage(): CoverageScan {
        return new TraceScanner(this.root, this.profile).coverage();
    }

    public head(): string {
        try {
            return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        } catch {
            return 'no-commit';
        }
    }

    private files(): Array<string> {
        const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: this.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        return listed.split('\n').filter((path) => path.length > 0 && existsSync(join(this.root, path)));
    }
}
