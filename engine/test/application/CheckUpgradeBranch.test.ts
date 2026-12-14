import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CheckBranch } from '../../src/application/CheckBranch.ts';
import { CheckUpgradeBranch } from '../../src/application/CheckUpgradeBranch.ts';
import { FakeBranchHistory } from '../support/FakeBranchHistory.ts';
import { FixedProfileSource } from '../support/FixedProfileSource.ts';
import { InMemoryStateStore } from '../support/InMemoryStateStore.ts';
import { ScriptedGateRunner } from '../support/ScriptedGateRunner.ts';
import { StaticGeneratedFiles } from '../support/StaticGeneratedFiles.ts';
import { loadRoomModel } from '../support/roomModel.ts';

const PROFILE = (ref: string, extra = ''): string => `## 1. Host inputs\n\n| Input | Value |\n|-------|-------|\n| Framework ref | \`https://x/fw\` @ \`${ref}\` |\n${extra}`;

function upgrade(from: string, to: string, paths: Array<string>, message = 'Upgraded the framework\n\nDocs-Impact: none — wiring', profileExtra = ''): FakeBranchHistory {
    const history = new FakeBranchHistory('base');
    history.add({ sha: 'base', paths: [] }, { 'pipeline.profile': PROFILE(from), '.pipeline/framework.lock': `ref ${from}\n` });
    history.add({ sha: 'u1', paths, message }, { 'pipeline.profile': PROFILE(to, profileExtra) });
    return history;
}

const WIRING = ['pipeline.profile', '.pipeline/framework.lock', '.pipeline/bin/pipeline', '.pipeline/registry.json', '.githooks/pre-commit', '.claude/skills/cl-pipeline/SKILL.md', '.claude/skills/cl-pipeline-check/references/x.md', '.claude/settings.json'];

describe('DST-FR-10 — CI accepts an infra/ branch that only upgrades the framework (OP-D4)', () => {
    // DST-FR-10-UNIT-TST-01
    it('DST-FR-10-UNIT-TST-01: only wiring changed and the profile only in its Framework ref row → an upgrade branch', () => {
        const result = new CheckUpgradeBranch(upgrade('v1.0.0', 'v1.1.0', WIRING)).execute('infra/framework-v1.1.0', 'main');
        assert.deepEqual(result, { summary: 'framework upgrade v1.0.0 → v1.1.0: only wiring changed (DST-FR-10)' });
        assert.equal(new CheckUpgradeBranch(upgrade('v1.0.0', 'v1.1.0', WIRING)).execute('feature/x', 'main'), null, 'only infra/ branches');
    });

    // DST-FR-10-UNIT-TST-02
    it('DST-FR-10-UNIT-TST-02: other files, other profile edits, or a major crossed without a Breaking-Changes trailer are named', () => {
        const check = (history: FakeBranchHistory): unknown => new CheckUpgradeBranch(history).execute('infra/framework', 'main');
        assert.deepEqual(check(upgrade('v1.0.0', 'v1.1.0', [...WIRING, 'src/main/Feed.ts'])), { problems: ['src/main/Feed.ts is not framework wiring — an upgrade branch changes nothing else (OP-D4)'] });
        assert.deepEqual(check(upgrade('v1.0.0', 'v1.1.0', WIRING, undefined, '| Base branch | `development` |\n')), { problems: ['pipeline.profile changes more than its Framework ref row'] });
        assert.deepEqual(check(upgrade('v1.0.0', 'v2.0.0', WIRING)), { problems: ["v1.0.0 → v2.0.0 crosses a major version — add a 'Breaking-Changes: <how each breaking change was handled>' trailer to the upgrade commit"] });
        assert.deepEqual(check(upgrade('v1.0.0', 'v2.0.0', WIRING, 'Upgraded\n\nBreaking-Changes: added the new Base branch row')), { summary: 'framework upgrade v1.0.0 → v2.0.0: only wiring changed (DST-FR-10)' });
    });

    // DST-FR-10-UNIT-TST-03
    it('DST-FR-10-UNIT-TST-03: pipeline ci passes such a branch without a run, still checking generated files and the pin', () => {
        const check = new CheckUpgradeBranch(upgrade('v1.0.0', 'v1.1.0', WIRING));
        const result = new CheckBranch(new InMemoryStateStore(), loadRoomModel(), new ScriptedGateRunner(), new StaticGeneratedFiles([]), { execute: () => [] }, new FixedProfileSource(), check).execute('infra/framework-v1.1.0');
        assert.equal(result.verdict, 'GatePassed');
        assert.deepEqual(result.checks.map((item) => item.name), ['Run state', 'Generated files', 'Framework ref']);
        assert.match(result.checks[0]?.summary ?? '', /framework upgrade v1\.0\.0 → v1\.1\.0/);

        const drifted = new CheckBranch(new InMemoryStateStore(), loadRoomModel(), new ScriptedGateRunner(), new StaticGeneratedFiles(['.claude/skills/cl-pipeline/SKILL.md differs']), { execute: () => [] }, new FixedProfileSource(), check).execute('infra/framework-v1.1.0');
        assert.equal(drifted.verdict, 'GateFailed');

        const other = new CheckUpgradeBranch(upgrade('v1.0.0', 'v1.1.0', [...WIRING, 'src/main/Feed.ts']));
        const refused = new CheckBranch(new InMemoryStateStore(), loadRoomModel(), new ScriptedGateRunner(), new StaticGeneratedFiles([]), { execute: () => [] }, new FixedProfileSource(), other).execute('infra/framework');
        assert.equal(refused.verdict, 'GateFailed');
        assert.match(refused.checks[0]?.summary ?? '', /no \.pipeline\/state for 'infra\/framework', and not an upgrade-only branch: src\/main\/Feed\.ts is not framework wiring/);
    });
});

describe('SKL-FR-09 — CI accepts the infra/ branch that first brings the framework in', () => {
    const SETUP = [...WIRING, 'CLAUDE.md', '.github/workflows/pipeline.yml', '.github/CODEOWNERS', 'dependency-cruiser.config.cjs'];
    function firstSetup(files: Record<string, string>, paths = SETUP): FakeBranchHistory {
        const history = new FakeBranchHistory('base');
        history.add({ sha: 'base', paths: [] }, { 'README.md': '# app' });
        history.add({ sha: 's1', paths }, files);
        return history;
    }
    const READY = { 'pipeline.profile': PROFILE('v0.1.0', '| Base branch | `main` |\n'), '.pipeline/framework.lock': 'ref v0.1.0\ncommit abc\n', '.pipeline/bin/pipeline': '#!/bin/sh\n' };

    // SKL-FR-09-UNIT-TST-01
    it('SKL-FR-09-UNIT-TST-01: base without a framework, head with the shim, lock and a filled profile → a setup branch; files outside wiring are listed', () => {
        const result = new CheckUpgradeBranch(firstSetup(READY)).execute('infra/pipeline-setup', 'main');
        assert.deepEqual(result, { summary: 'framework setup at v0.1.0: the base had no framework (SKL-FR-09) · also changed: .github/CODEOWNERS, .github/workflows/pipeline.yml, CLAUDE.md, dependency-cruiser.config.cjs' });
    });

    // SKL-FR-09-UNIT-TST-02
    it('SKL-FR-09-UNIT-TST-02: a missing shim or lock, or {{placeholders}} left in the profile, are named', () => {
        const check = (files: Record<string, string>): unknown => new CheckUpgradeBranch(firstSetup(files)).execute('infra/pipeline-setup', 'main');
        assert.deepEqual(check({ 'pipeline.profile': PROFILE('v0.1.0') }), { problems: [
            '.pipeline/framework.lock is missing — run pipeline setup',
            '.pipeline/bin/pipeline is missing — run pipeline setup',
        ] });
        assert.deepEqual(check({ ...READY, 'pipeline.profile': PROFILE('v0.1.0', '| Base branch | `{{main or development}}` |\n') }), { problems: ['pipeline.profile still has {{placeholders}} — fill them before the setup PR'] });
    });
});
