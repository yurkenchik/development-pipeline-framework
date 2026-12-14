#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ConstraintsManifestBuilder } from '../src/infrastructure/ConstraintsManifestBuilder.ts';

// ENG-FR-11 — node engine/tools/build-constraints.ts [--check]
// Regenerates engine/data/constraints.json from every milestone's CONSTRAINTS.md. --check fails when it is stale
// or when a rule of a milestone is not cited exactly once by that milestone's constraints.
const frameworkRoot = fileURLToPath(new URL('../../', import.meta.url));
const target = fileURLToPath(new URL('../data/constraints.json', import.meta.url));
const builder = new ConstraintsManifestBuilder(frameworkRoot);
const manifest = builder.build();
const rendered = builder.render(manifest);
const problems = builder.coverageProblems(manifest);

if (process.argv.includes('--check')) {
    const stale = !existsSync(target) || readFileSync(target, 'utf8') !== rendered;
    for (const problem of problems) {
        process.stderr.write(`coverage: ${problem}\n`);
    }
    if (stale) {
        process.stderr.write('constraints.json is stale — run: node engine/tools/build-constraints.ts\n');
    }
    process.exitCode = stale || problems.length > 0 ? 1 : 0;
    if (process.exitCode === 0) {
        process.stdout.write(`constraints.json is current (${manifest.constraints.length} constraints, every rule cited once)\n`);
    }
} else {
    writeFileSync(target, rendered);
    process.stdout.write(`wrote constraints.json (${manifest.constraints.length} constraints)\n`);
    for (const problem of problems) {
        process.stderr.write(`coverage: ${problem}\n`);
    }
    process.exitCode = problems.length > 0 ? 1 : 0;
}
