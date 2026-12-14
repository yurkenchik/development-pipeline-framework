import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FrameworkGeneratedFiles } from '../../src/infrastructure/FrameworkGeneratedFiles.ts';

const FRAMEWORK_ROOT = new URL('../../../', import.meta.url).pathname;
const REGISTRY = join(FRAMEWORK_ROOT, 'milestones', '06-pipeline-rules', 'registry.json');

function host(): string {
    const root = mkdtempSync(join(tmpdir(), 'pipeline-ci-host-'));
    mkdirSync(join(root, '.pipeline'));
    return root;
}

describe('CI-FR-04 — the generated files CI depends on are current', () => {
    // CI-FR-04-UNIT-TST-02
    it('CI-FR-04-UNIT-TST-02: the framework is current and the host snapshot matches → no problems', () => {
        const root = host();
        copyFileSync(REGISTRY, join(root, '.pipeline', 'registry.json'));
        assert.deepEqual(new FrameworkGeneratedFiles(FRAMEWORK_ROOT, root).problems(), []);
    });

    // CI-FR-04-UNIT-TST-03
    it('CI-FR-04-UNIT-TST-03: a missing or edited host snapshot is a problem, named with its path', () => {
        const missing = host();
        assert.match(new FrameworkGeneratedFiles(FRAMEWORK_ROOT, missing).problems().join('\n'), /\.pipeline\/registry\.json is missing/);

        const edited = host();
        const registry = JSON.parse(readFileSync(REGISTRY, 'utf8')) as { rules: Array<{ enabled: boolean }> };
        const first = registry.rules[0];
        assert.ok(first !== undefined);
        first.enabled = !first.enabled;
        writeFileSync(join(edited, '.pipeline', 'registry.json'), JSON.stringify(registry));
        assert.match(new FrameworkGeneratedFiles(FRAMEWORK_ROOT, edited).problems().join('\n'), /\.pipeline\/registry\.json differs from the framework registry/);
    });
});
