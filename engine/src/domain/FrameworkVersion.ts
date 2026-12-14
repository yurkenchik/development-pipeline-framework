// DST-FR-13 (OP-D8) — a framework release number: X.Y.Z with an optional pre-release (-rc.1). Tags carry a leading v.
const PATTERN = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export type VersionBump = 'major' | 'minor' | 'patch';

export class FrameworkVersion {
    public readonly major: number;
    public readonly minor: number;
    public readonly patch: number;
    private readonly pre: ReadonlyArray<string>;

    private constructor(major: number, minor: number, patch: number, pre: ReadonlyArray<string>) {
        this.major = major;
        this.minor = minor;
        this.patch = patch;
        this.pre = pre;
    }

    public static parse(text: string): FrameworkVersion | null {
        const match = PATTERN.exec(text.trim());
        if (match === null) {
            return null;
        }
        return new FrameworkVersion(Number(match[1]), Number(match[2]), Number(match[3]), match[4] === undefined ? [] : match[4].split('.'));
    }

    public get preRelease(): boolean {
        return this.pre.length > 0;
    }

    public toString(): string {
        return `${this.major}.${this.minor}.${this.patch}${this.preRelease ? `-${this.pre.join('.')}` : ''}`;
    }

    public tag(): string {
        return `v${this.toString()}`;
    }

    // Semver order: numbers first; a pre-release sorts before its release; numeric pre-release parts compare as numbers.
    public compare(other: FrameworkVersion): number {
        const core = this.major - other.major || this.minor - other.minor || this.patch - other.patch;
        if (core !== 0) {
            return Math.sign(core);
        }
        if (this.preRelease !== other.preRelease) {
            return this.preRelease ? -1 : 1;
        }
        for (let i = 0; i < Math.max(this.pre.length, other.pre.length); i += 1) {
            const a = this.pre[i];
            const b = other.pre[i];
            if (a === undefined || b === undefined) {
                return a === undefined ? -1 : 1;
            }
            const numeric = /^\d+$/.test(a) && /^\d+$/.test(b);
            const order = numeric ? Number(a) - Number(b) : a < b ? -1 : a > b ? 1 : 0;
            if (order !== 0) {
                return Math.sign(order);
            }
        }
        return 0;
    }

    // DST-FR-14 — which number grew since `previous`; null when this is not higher.
    public bumpFrom(previous: FrameworkVersion): VersionBump | null {
        if (this.compare(previous) <= 0) {
            return null;
        }
        if (this.major !== previous.major) {
            return 'major';
        }
        return this.minor !== previous.minor ? 'minor' : 'patch';
    }
}
