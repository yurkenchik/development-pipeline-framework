import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { CoverageScan } from '../domain/CoverageScan.ts';
import type { PipelineProfile } from '../domain/PipelineProfile.ts';
import { GlobPattern } from '../domain/GlobPattern.ts';
import { RequirementsDocument } from '../domain/RequirementsDocument.ts';
import { DocsFinder } from './evaluators/DocsFinder.ts';

// VAL-FR-08 — one ID occurrence in a test or production file.
interface TraceHit {
    readonly id: string;
    readonly testId: string | null;
    readonly path: string;
    readonly line: number;
}

const LOOSE_ID = /\b([A-Za-z][A-Za-z0-9]*)[-_](BR|FR|br|fr)[-_](\d+)\b/g;

// VAL-FR-08 — the requirement ↔ test ↔ code trace, read from the host (the engine's port of check-traceability.mjs): requirements
// from every REQUIREMENTS.md under the docs home; derived test IDs ({ID}-<LEVEL>-TST-NN) from the test paths; requirement IDs
// annotated in the production paths. Files come from git (tracked + untracked, ignored excluded).
export class TraceScanner {
    private readonly root: string;
    private readonly profile: PipelineProfile;
    public readonly defined: ReadonlyMap<string, string>;
    // Retired requirements stay defined (a tag naming one is no orphan) but need no coverage.
    public readonly retired: ReadonlySet<string>;
    public readonly codes: ReadonlySet<string>;

    public constructor(root: string, profile: PipelineProfile) {
        this.root = root;
        this.profile = profile;
        const defined = new Map<string, string>();
        const codes = new Set<string>();
        const retired = new Set<string>();
        for (const path of new DocsFinder().find(root, profile.docsHome, 'REQUIREMENTS.md')) {
            const doc = RequirementsDocument.parse(readFileSync(path, 'utf8'));
            if (doc.featureCode.length > 0) {
                codes.add(doc.featureCode);
            }
            for (const requirement of doc.requirements) {
                defined.set(requirement.id, relative(root, path));
                if (requirement.retired !== null) {
                    retired.add(requirement.id);
                }
                codes.add(requirement.code);
            }
        }
        this.defined = defined;
        this.retired = retired;
        this.codes = codes;
    }

    public testHits(): Array<TraceHit> {
        return this.hits(this.profile.testGlobs);
    }

    public codeHits(): Array<TraceHit> {
        return this.hits(this.profile.productionGlobs).filter((hit) => hit.testId === null);
    }

    // VAL-FR-08 · TS-19 — spellings of a known feature code's IDs that are not the canonical ID, verbatim.
    public nonCanonical(): Array<{ readonly text: string; readonly canonical: string; readonly path: string; readonly line: number }> {
        const found: Array<{ text: string; canonical: string; path: string; line: number }> = [];
        for (const path of this.files([...this.profile.testGlobs, ...this.profile.productionGlobs])) {
            this.read(path).forEach((text, index) => {
                for (const match of text.matchAll(LOOSE_ID)) {
                    const code = (match[1] as string).toUpperCase();
                    if (!this.codes.has(code)) {
                        continue;
                    }
                    const kind = (match[2] as string).toUpperCase();
                    const canonical = [...this.defined.keys()].find((id) => id.startsWith(`${code}-${kind}-`) && Number(id.split('-').pop()) === Number(match[3]));
                    if (canonical !== undefined && canonical !== match[0]) {
                        found.push({ text: match[0], canonical, path, line: index + 1 });
                    }
                }
            });
        }
        return found;
    }

    public coverage(): CoverageScan {
        const tests = this.testHits().filter((hit) => hit.testId !== null);
        const code = this.codeHits();
        const requirements = [...this.defined.keys()].filter((id) => !this.retired.has(id)).sort().map((id) => ({
            id,
            tests: [...new Set(tests.filter((hit) => hit.id === id).map((hit) => hit.testId ?? ''))].sort(),
            code: [...new Set(code.filter((hit) => hit.id === id).map((hit) => `${hit.path}:${hit.line}`))].sort(),
        }));
        const orphans = [...new Set([...tests, ...code].map((hit) => hit.id).filter((id) => !this.defined.has(id)))].sort();
        return { requirements, orphans };
    }

    // Host-relative paths matching any of the globs.
    public files(globs: ReadonlyArray<string>): Array<string> {
        const patterns = globs.map((glob) => new GlobPattern(glob));
        let listed = '';
        try {
            listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: this.root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        } catch {
            return [];
        }
        return listed.split('\n').filter((path) => path.length > 0 && patterns.some((pattern) => pattern.matches(path))).sort();
    }

    public read(path: string): Array<string> {
        try {
            return readFileSync(join(this.root, path), 'utf8').split('\n');
        } catch {
            return [];
        }
    }

    private hits(globs: ReadonlyArray<string>): Array<TraceHit> {
        if (this.codes.size === 0) {
            return [];
        }
        const codes = [...this.codes].map((code) => code.replace(/[^A-Z0-9]/g, '')).join('|');
        const pattern = new RegExp(`\\b((?:${codes})-(?:BR|FR)-\\d+)(-[A-Z0-9]+-TST-\\d+)?\\b`, 'g');
        const hits: Array<TraceHit> = [];
        for (const path of this.files(globs)) {
            this.read(path).forEach((text, index) => {
                for (const match of text.matchAll(pattern)) {
                    const id = match[1] as string;
                    hits.push({ id, testId: match[2] === undefined ? null : `${id}${match[2]}`, path, line: index + 1 });
                }
            });
        }
        return hits;
    }
}
