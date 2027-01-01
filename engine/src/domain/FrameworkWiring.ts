const WIRING_FILES: ReadonlyArray<string> = ['pipeline.profile', '.pipeline/bin/pipeline', '.pipeline/framework.lock', '.pipeline/registry.json', '.claude/settings.json'];
const WIRING_FOLDERS: ReadonlyArray<string> = ['.githooks/', '.claude/skills/cl-pipeline/', '.claude/skills/cl-pipeline-check/'];

// DST-FR-10 — what an upgrade writes; anything else on an infra/ branch is real work and needs a run. One list for CI
// (CheckUpgradeBranch) and the commit hook (CheckStaged, B10).
export const FrameworkWiring = {
    carriesUpgrade(branch: string): boolean {
        return branch.startsWith('infra/');
    },

    includes(path: string): boolean {
        return WIRING_FILES.includes(path) || WIRING_FOLDERS.some((folder) => path.startsWith(folder));
    },
};
