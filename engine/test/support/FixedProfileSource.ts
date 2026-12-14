import type { ProfileSource } from '../../src/application/ports/ProfileSource.ts';
import type { PipelineProfile } from '../../src/domain/PipelineProfile.ts';

export const DEFAULT_PROFILE: PipelineProfile = {
    docsHome: 'docs',
    testGlobs: ['src/test/**'],
    productionGlobs: ['src/main/**'],
    sliceTestCommand: 'run-slice {slice}',
    fullSuiteCommand: 'run-all',
    baseBranch: 'main',
    checkCommands: [
        { constraints: ['AR-01', 'AR-03', 'AR-05'], command: 'node -e "process.exit(0)"' },
        { constraints: ['TS-06', 'TS-12', 'TS-13', 'TS-14', 'TS-15', 'TS-18', 'TS-26', 'TS-27', 'TS-29', 'TS-31'], command: 'node -e "process.exit(0)"' },
    ],
    milestones: [1, 2, 3, 4, 5, 6].map((milestone) => ({ milestone, active: true, reason: '' })),
    ruleSets: ['REQ', 'ARC', 'TST', 'FMT', 'ISO', 'DSN', 'DOC'].map((prefix) => ({ prefix, active: true, reason: '' })),
    overrides: [],
    ladderOverrides: [],
    fingerprint: 'profile-v1',
    frameworkRef: { repository: 'https://github.com/example/development-pipeline-framework', ref: 'v0.1.0' },
};

// Test double for the ProfileSource port — a profile the test edits in place.
export class FixedProfileSource implements ProfileSource {
    public profile: PipelineProfile;

    public constructor(profile: PipelineProfile = DEFAULT_PROFILE) {
        this.profile = profile;
    }

    public load(): PipelineProfile {
        return this.profile;
    }
}
