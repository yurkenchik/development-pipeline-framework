import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineOwned } from '../../src/domain/EngineOwnedPaths.ts';

describe('ENG-FR-08 · CI-FR-14 — the engine\'s own paths, one definition for every check', () => {
    // ENG-FR-08-UNIT-TST-05
    it('ENG-FR-08-UNIT-TST-05: .pipeline/ and the root ROADMAP.md are the engine\'s; nothing else is', () => {
        for (const path of ['.pipeline/state/analysis--system-scope.json', '.pipeline/registry.json', 'ROADMAP.md']) {
            assert.equal(isEngineOwned(path), true, path);
        }
        for (const path of ['docs/news-feed/ROADMAP.md', 'roadmap.md', 'ROADMAP.md.bak', '.pipelines/x', 'pipeline.profile', '.githooks/pre-commit']) {
            assert.equal(isEngineOwned(path), false, path);
        }
    });
});
