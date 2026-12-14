import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WiringDrift } from '../../src/infrastructure/WiringDrift.ts';

function framework(): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-drift-fw-'));
    mkdirSync(join(root, 'distribution', 'shim'), { recursive: true });
    writeFileSync(join(root, 'distribution', 'shim', 'pipeline'), '#!/bin/sh\necho shim\n');
    for (const skill of ['cl-pipeline', 'cl-pipeline-check']) {
        mkdirSync(join(root, 'skills', skill, 'references'), { recursive: true });
        writeFileSync(join(root, 'skills', skill, 'SKILL.md'), `# ${skill}\n`);
        writeFileSync(join(root, 'skills', skill, 'references', 'a.md'), 'a\n');
    }
    return root;
}

function host(from: string): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-drift-host-'));
    mkdirSync(join(root, '.pipeline', 'bin'), { recursive: true });
    cpSync(join(from, 'distribution', 'shim', 'pipeline'), join(root, '.pipeline', 'bin', 'pipeline'));
    mkdirSync(join(root, '.claude', 'skills'), { recursive: true });
    for (const skill of ['cl-pipeline', 'cl-pipeline-check']) {
        cpSync(join(from, 'skills', skill), join(root, '.claude', 'skills', skill), { recursive: true });
    }
    return root;
}

describe('DST-FR-11 — the host\'s copies are the pinned framework\'s', () => {
    // DST-FR-11-UNIT-TST-01
    it('DST-FR-11-UNIT-TST-01: an exact copy passes; an edited, missing or extra file is named with the fix', () => {
        const fw = framework();
        const clean = host(fw);
        assert.deepEqual(new WiringDrift(fw, clean).problems(), []);

        const edited = host(fw);
        writeFileSync(join(edited, '.claude', 'skills', 'cl-pipeline', 'SKILL.md'), '# mine\n');
        writeFileSync(join(edited, '.claude', 'skills', 'cl-pipeline-check', 'extra.md'), 'x\n');
        rmSync(join(edited, '.claude', 'skills', 'cl-pipeline', 'references', 'a.md'));
        writeFileSync(join(edited, '.pipeline', 'bin', 'pipeline'), '#!/bin/sh\n');
        assert.deepEqual(new WiringDrift(fw, edited).problems(), [
            ".pipeline/bin/pipeline differs from the pinned framework's distribution/shim/pipeline — run 'pipeline upgrade' or revert it",
            ".claude/skills/cl-pipeline/SKILL.md differs from the pinned framework — run 'pipeline upgrade' or revert it",
            ".claude/skills/cl-pipeline/references/a.md is missing — run 'pipeline upgrade' or revert it",
            ".claude/skills/cl-pipeline-check/extra.md is not in the pinned framework — remove it",
        ]);
    });

    // DST-FR-11-UNIT-TST-02
    it('DST-FR-11-UNIT-TST-02: a host without the shim is not checked (machine-local wiring, before setup)', () => {
        const fw = framework();
        const legacy = mkdtempSync(join(tmpdir(), 'pipeline-drift-legacy-'));
        assert.deepEqual(new WiringDrift(fw, legacy).problems(), []);
    });
});
