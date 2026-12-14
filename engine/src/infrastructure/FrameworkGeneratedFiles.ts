import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';
import type { GeneratedFiles } from '../application/ports/GeneratedFiles.ts';
import { ConstraintsManifestBuilder } from './ConstraintsManifestBuilder.ts';
import { GitHooksInstaller } from './GitHooksInstaller.ts';
import { WiringDrift } from './WiringDrift.ts';

const HOST_SNAPSHOT = '.pipeline/registry.json';

// CI-FR-04 — the framework's constraints.json and registry are what their sources generate, and the host's registry
// snapshot is that registry. Each check is the framework's own --check, so CI and a local run agree (CI-BR-03).
export class FrameworkGeneratedFiles implements GeneratedFiles {
    private readonly frameworkRoot: string;
    private readonly hostRoot: string;

    public constructor(frameworkRoot: string, hostRoot: string) {
        this.frameworkRoot = frameworkRoot;
        this.hostRoot = hostRoot;
    }

    public problems(): ReadonlyArray<string> {
        return [...this.constraints(), ...this.registry(), ...this.snapshot(), ...new WiringDrift(this.frameworkRoot, this.hostRoot).problems(), ...this.githooks()];
    }

    private constraints(): ReadonlyArray<string> {
        const builder = new ConstraintsManifestBuilder(this.frameworkRoot);
        const manifest = builder.build();
        const target = join(this.frameworkRoot, 'engine', 'data', 'constraints.json');
        const stale = !existsSync(target) || readFileSync(target, 'utf8') !== builder.render(manifest);
        return [
            ...(stale ? ['framework engine/data/constraints.json is stale (node engine/tools/build-constraints.ts)'] : []),
            ...builder.coverageProblems(manifest).map((problem) => `framework constraints coverage: ${problem}`),
        ];
    }

    private registry(): ReadonlyArray<string> {
        const tool = join(this.frameworkRoot, 'milestones', '06-pipeline-rules', 'tools', 'build-registry.mjs');
        const run = spawnSync(process.execPath, [tool, '--check'], { cwd: this.frameworkRoot, encoding: 'utf8' });
        if (run.error !== undefined) {
            throw run.error;
        }
        return run.status === 0 ? [] : [`framework registry is stale (node milestones/06-pipeline-rules/tools/build-registry.mjs): ${`${run.stdout}${run.stderr}`.trim()}`];
    }

    // DST-FR-11 — committed .githooks/ are what this framework's install writes (core.hooksPath is per clone, so not checked here).
    private githooks(): ReadonlyArray<string> {
        const installer = new GitHooksInstaller(this.hostRoot, process.execPath, join(this.frameworkRoot, 'engine', 'src', 'cli', 'cli.ts'));
        return installer.portable() ? installer.scriptProblems().map((problem) => `.githooks/${problem} — run 'pipeline githooks install' and commit it`) : [];
    }

    private snapshot(): ReadonlyArray<string> {
        const path = join(this.hostRoot, HOST_SNAPSHOT);
        if (!existsSync(path)) {
            return [`${HOST_SNAPSHOT} is missing — copy the framework registry into the host`];
        }
        const framework = JSON.parse(readFileSync(join(this.frameworkRoot, 'milestones', '06-pipeline-rules', 'registry.json'), 'utf8')) as unknown;
        const host = JSON.parse(readFileSync(path, 'utf8')) as unknown;
        return isDeepStrictEqual(host, framework) ? [] : [`${HOST_SNAPSHOT} differs from the framework registry — re-copy it from the framework ref`];
    }
}
