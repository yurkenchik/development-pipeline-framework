import type { RoomModel } from '../domain/RoomModel.ts';
import type { GitRepository } from './ports/GitRepository.ts';
import type { ProfileSource } from './ports/ProfileSource.ts';
import type { StagedChange } from './ports/StagedChange.ts';
import { DocsImpactTrailer } from '../domain/DocsImpactTrailer.ts';
import { GlobPattern } from '../domain/GlobPattern.ts';
import { HookBranch } from './HookBranch.ts';

const SCISSORS = /^# -+ >8 -+$/;

// CI-FR-11 — commit-msg: the Docs-Impact trailer CI asks of a commit staging test or production paths (CI-FR-09).
// git's comment lines (and everything under `git commit -v`'s scissors line) are not part of the message.
export class CheckMessage {
    private readonly git: GitRepository;
    private readonly model: RoomModel;
    private readonly profiles: ProfileSource;
    private readonly staged: StagedChange;

    public constructor(git: GitRepository, model: RoomModel, profiles: ProfileSource, staged: StagedChange) {
        this.git = git;
        this.model = model;
        this.profiles = profiles;
        this.staged = staged;
    }

    public execute(raw: string): string | null {
        if (new HookBranch(this.model).classify(this.git.currentBranch()) !== 'work' || this.staged.merging()) {
            return null;
        }
        const profile = this.profiles.load();
        const code = [...profile.testGlobs, ...profile.productionGlobs].map((glob) => new GlobPattern(glob));
        if (!this.staged.paths().some((path) => code.some((glob) => glob.matches(path)))) {
            return null;
        }
        const lines = raw.split('\n');
        const cut = lines.findIndex((line) => SCISSORS.test(line));
        const message = (cut === -1 ? lines : lines.slice(0, cut)).filter((line) => !line.startsWith('#')).join('\n');
        return new DocsImpactTrailer().problem(message);
    }
}
