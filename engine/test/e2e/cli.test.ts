import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ENGINE_ROOT, hostRepo, openRun, pipeline, PROFILE } from '../support/hostRepo.ts';

describe('ENG-BR — the engine end to end, through its command line', () => {
    let host: string;

    beforeEach(() => {
        host = hostRepo('feature/news-feed');
    });

    // ENG-BR-03-E2E-TST-01
    it('ENG-BR-03-E2E-TST-01: runs with plain node, no install, no build, no dependencies', () => {
        const manifest = JSON.parse(readFileSync(join(ENGINE_ROOT, 'package.json'), 'utf8')) as Record<string, unknown>;
        assert.equal(manifest['dependencies'], undefined);
        assert.equal(manifest['devDependencies'], undefined);
        assert.equal(existsSync(join(ENGINE_ROOT, 'node_modules')), false);
        const result = pipeline(host, 'init');
        assert.equal(result.status, 1, 'RunStart not passed yet — the run exists, no room is open');
        assert.match(result.stdout, /RunStart hasn't passed/);
        assert.ok(existsSync(join(host, '.pipeline', 'state', 'feature--news-feed.json')));
    });

    // ENG-BR-01-E2E-TST-01
    it('ENG-BR-01-E2E-TST-01: status reads the one state the engine wrote, as text and as JSON', () => {
        openRun(host);
        const text = pipeline(host, 'status');
        assert.equal(text.status, 0, text.stderr);
        assert.match(text.stdout, /^Pipeline · branch feature\/news-feed · Room: Requirements \(entered \d{4}-\d{2}-\d{2}\)/);
        const json = pipeline(host, 'status', '--json');
        assert.equal(JSON.parse(json.stdout).room, 'requirements');
    });

    // ENG-BR-02-E2E-TST-01
    it('ENG-BR-02-E2E-TST-01: no command moves the run forward without a passed gate, and no skip exists', () => {
        openRun(host);
        const advance = pipeline(host, 'advance');
        assert.equal(advance.status, 1, 'the Requirements gate has unresolved items, so the run stays');
        assert.match(advance.stdout, /NeedsConsideration/);
        assert.equal(JSON.parse(pipeline(host, 'status', '--json').stdout).room, 'requirements');

        const skip = pipeline(host, 'skip');
        assert.equal(skip.status, 2);
        const forward = pipeline(host, 'escape', '--to', 'design', '--reason', 'faster');
        assert.equal(forward.status, 1);
        assert.match(forward.stderr, /escape-off-ladder|escape-not-backward/);
        assert.equal(JSON.parse(pipeline(host, 'status', '--json').stdout).room, 'requirements');
    });

    // ENG-FR-07-UNIT-TST-01 · ENG-FR-08-UNIT-TST-01 (through the command line)
    it('ENG-FR-07 / ENG-FR-08: park, take and drop through the command line', () => {
        openRun(host);
        const parked = pipeline(host, 'park', 'feed caching', '--for', 'architecture', '--by', 'human');
        assert.equal(parked.status, 0, parked.stderr);
        assert.match(parked.stdout, /PARK-001/);
        assert.equal(pipeline(host, 'park', 'scope tweak', '--for', 'requirements').status, 1);
        assert.equal(pipeline(host, 'park', '--for', 'design').status, 2, 'no item text is a usage error');
        assert.equal(pipeline(host, 'park', 'take', 'PARK-001').status, 1, 'not in its room yet');
        assert.equal(pipeline(host, 'park', 'drop', 'PARK-001').status, 2, 'missing --reason is a usage error');
        assert.equal(JSON.parse(pipeline(host, 'status', '--json').stdout).room, 'requirements');
    });

    // G3-E2E-TST-01
    it('G3-E2E-TST-01: resolve takes several violation IDs or a range, all or none; a constraint ID stays one at a time', () => {
        openRun(host);
        const unknown = pipeline(host, 'resolve', 'VIO-001..VIO-003', '--reason', 'checkout noise');
        assert.equal(unknown.status, 1);
        assert.match(unknown.stderr, /unknown-violation/);
        const backwards = pipeline(host, 'resolve', 'VIO-003..VIO-001', '--reason', 'x');
        assert.match(backwards.stderr, /bad-violation-range/);
        assert.equal(pipeline(host, 'resolve', 'RS-04', 'RC-08', '--as', 'passed', '--reason', 'x').status, 2, 'two constraint IDs are a usage error');
    });

    // ENG-FR-09 (through the command line, as the G2 hook will call it)
    it('ENG-FR-09: can-write answers with exit 0 / 1, as text or JSON, for absolute or relative paths', () => {
        openRun(host);
        rmSync(join(host, 'pipeline.profile'));
        assert.equal(pipeline(host, 'can-write', 'src/main/Feed.java').status, 2, 'no pipeline.profile is a configuration error');
        writeFileSync(join(host, 'pipeline.profile'), PROFILE);
        const refused = pipeline(host, 'can-write', 'src/main/Feed.java');
        assert.equal(refused.status, 1);
        assert.match(refused.stdout, /refused/);
        const allowed = pipeline(host, 'can-write', join(host, 'docs', 'news-feed', 'REQUIREMENTS.md'), '--json');
        assert.equal(allowed.status, 0, allowed.stderr);
        assert.deepEqual(Object.keys(JSON.parse(allowed.stdout)), ['path', 'allowed', 'category', 'reason']);
        assert.equal(JSON.parse(allowed.stdout).path, 'docs/news-feed/REQUIREMENTS.md');
        assert.equal(pipeline(host, 'can-write').status, 2, 'no path is a usage error');
    });

    // ENG-FR-12..14 (through the command line)
    it('ENG-FR-12..14: gate reports without moving; judge and resolve settle NeedsConsideration items', () => {
        openRun(host);
        const gate = pipeline(host, 'gate');
        assert.equal(gate.status, 1);
        assert.match(gate.stdout, /^ValidationRun::RequirementsCompliance {3}branch=feature\/news-feed {3}stage=Requirements/);
        assert.match(gate.stdout, /RC-06 .* GateFailed +\S*open-questions\.md missing/);
        assert.doesNotMatch(gate.stdout, /RC-07|narration/, 'no handwritten narration is asked for (FW-DEC-46)');
        assert.match(gate.stdout, /RC-17 .* NeedsConsideration +mechanical validator not built \(G6\)/, 'Hardening sets stay unbuilt (OP-V5)');
        assert.match(gate.stdout, /RC-04 .* GateFailed +no REQUIREMENTS\.md under docs\/ changed on this branch/, 'V1 checks run for real');
        assert.ok(existsSync(join(host, '.pipeline', 'runs', 'feature--news-feed')));

        assert.equal(pipeline(host, 'judge', 'RC-05', '--pass').status, 0);
        assert.equal(pipeline(host, 'judge', 'RC-04', '--pass').status, 1, 'RC-04 has no judgment part');
        assert.equal(pipeline(host, 'judge', 'RC-05').status, 2, 'one of --pass / --concern');
        assert.equal(pipeline(host, 'resolve', 'RC-05', '--as', 'passed', '--reason', 'x').status, 1, 'RC-05 already passes');
        assert.equal(pipeline(host, 'resolve', 'RC-06', '--as', 'tradeoff', '--reason', 'later').status, 1, 'Blocking failure');
        assert.equal(pipeline(host, 'resolve', 'RC-04', '--as', 'passed', '--reason', 'x').status, 1, 'a proven Blocking failure is fixed, not resolved');
        const resolved = pipeline(host, 'resolve', 'RC-17', '--as', 'passed', '--reason', 'hardening reviewed by hand');
        assert.equal(resolved.status, 0, resolved.stderr);
        assert.ok(existsSync(join(host, '.pipeline', 'attestations', 'feature--news-feed', 'requirements-compliance', 'resolutions.json')));
        assert.match(pipeline(host, 'gate').stdout, /RC-17 .* GatePassed +resolved by the human: hardening reviewed by hand/);
        assert.equal(JSON.parse(pipeline(host, 'status', '--json').stdout).room, 'requirements');
    });

    // ENG-FR-18-UNIT-TST-01
    it('ENG-FR-18-UNIT-TST-01: exit codes are 0 done, 1 refused, 2 usage or configuration error', () => {
        assert.equal(pipeline(host, 'status').status, 1, 'not initialised is a refusal');
        assert.equal(pipeline(host, 'init').status, 1, 'run created, RunStart not passed');
        assert.equal(pipeline(host, 'init').status, 1, 'already initialised');
        assert.match(pipeline(host, 'init').stderr, /already-initialised/);
        assert.equal(pipeline(host, 'escape', '--to', 'requirements').status, 2, 'missing --reason is a usage error');
        assert.equal(pipeline(host, 'frobnicate').status, 2);

        const protectedHost = hostRepo('development');
        const refused = pipeline(protectedHost, 'init');
        assert.equal(refused.status, 1);
        assert.match(refused.stderr, /protected-branch/);

        const elsewhere = pipeline(tmpdir(), 'status', '--root', host);
        assert.equal(elsewhere.status, 0, '--root points the engine at a host from anywhere');
    });
});
