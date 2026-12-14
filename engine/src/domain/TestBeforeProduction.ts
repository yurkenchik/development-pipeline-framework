import type { BranchCommit } from './BranchCommit.ts';
import type { RoomId } from './RoomId.ts';
import { GlobPattern } from './GlobPattern.ts';

// CI-FR-06 (TS-02 as CI sees it) — inside Testing, the first commit that changes production paths comes after a commit
// that changed test paths. The red run itself is a local record (FW-DEC-16): Layer 1 held it; per requirement the order
// is TS-01's. On fix/ an attested repro-impossible.md waives the order.
export class TestBeforeProduction {
    private readonly tests: ReadonlyArray<GlobPattern>;
    private readonly production: ReadonlyArray<GlobPattern>;

    public constructor(testGlobs: ReadonlyArray<string>, productionGlobs: ReadonlyArray<string>) {
        this.tests = testGlobs.map((glob) => new GlobPattern(glob));
        this.production = productionGlobs.map((glob) => new GlobPattern(glob));
    }

    public problems(commits: ReadonlyArray<BranchCommit>, rooms: ReadonlyArray<RoomId | null>, reproImpossible: boolean): Array<string> {
        if (reproImpossible) {
            return [];
        }
        let tested = false;
        for (const [index, commit] of commits.entries()) {
            if (rooms[index] !== 'testing') {
                continue;
            }
            const isTest = (path: string): boolean => this.tests.some((glob) => glob.matches(path));
            const touchesProduction = commit.paths.some((path) => !isTest(path) && this.production.some((glob) => glob.matches(path)));
            if (touchesProduction && !tested) {
                return [`${commit.sha}: production changed in Testing before any test commit`];
            }
            tested = tested || commit.paths.some(isTest);
        }
        return [];
    }
}
