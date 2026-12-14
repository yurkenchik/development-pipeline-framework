import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SHIM = '.pipeline/bin/pipeline';
const SKILLS: ReadonlyArray<string> = ['cl-pipeline', 'cl-pipeline-check'];
const FIX = "run 'pipeline upgrade' or revert it";

function files(root: string): Array<string> {
    if (!existsSync(root)) {
        return [];
    }
    return readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(root, join(entry.parentPath, entry.name)))
        .sort();
}

// DST-FR-11 — a host with the shim carries exact copies of the pinned framework's shim and skills. Hand edits would
// make the host run something no version contains. A host without the shim (machine-local wiring) isn't checked.
export class WiringDrift {
    private readonly frameworkRoot: string;
    private readonly hostRoot: string;

    public constructor(frameworkRoot: string, hostRoot: string) {
        this.frameworkRoot = frameworkRoot;
        this.hostRoot = hostRoot;
    }

    public problems(): Array<string> {
        const shim = join(this.hostRoot, SHIM);
        if (!existsSync(shim)) {
            return [];
        }
        const problems: Array<string> = [];
        if (readFileSync(shim, 'utf8') !== readFileSync(join(this.frameworkRoot, 'distribution', 'shim', 'pipeline'), 'utf8')) {
            problems.push(`${SHIM} differs from the pinned framework's distribution/shim/pipeline — ${FIX}`);
        }
        for (const skill of SKILLS) {
            const source = join(this.frameworkRoot, 'skills', skill);
            const copy = join(this.hostRoot, '.claude', 'skills', skill);
            const expected = files(source);
            for (const path of expected) {
                const label = `.claude/skills/${skill}/${path}`;
                if (!existsSync(join(copy, path))) {
                    problems.push(`${label} is missing — ${FIX}`);
                } else if (readFileSync(join(copy, path), 'utf8') !== readFileSync(join(source, path), 'utf8')) {
                    problems.push(`${label} differs from the pinned framework — ${FIX}`);
                }
            }
            for (const extra of files(copy).filter((path) => !expected.includes(path))) {
                problems.push(`.claude/skills/${skill}/${extra} is not in the pinned framework — remove it`);
            }
        }
        return problems;
    }
}
