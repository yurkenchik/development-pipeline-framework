// ENG-FR-09 — profile globs: `**` spans folders, `*` and `?` stay inside one; a pattern without `/` matches the file name anywhere.
export class GlobPattern {
    private readonly expression: RegExp;

    public constructor(pattern: string) {
        this.expression = GlobPattern.compile(pattern);
    }

    public matches(path: string): boolean {
        return this.expression.test(path);
    }

    private static compile(pattern: string): RegExp {
        let source = '';
        for (let index = 0; index < pattern.length; index += 1) {
            const char = pattern[index] as string;
            if (char === '*' && pattern[index + 1] === '*') {
                const followedBySlash = pattern[index + 2] === '/';
                source += followedBySlash ? '(?:.*/)?' : '.*';
                index += followedBySlash ? 2 : 1;
            } else if (char === '*') {
                source += '[^/]*';
            } else if (char === '?') {
                source += '[^/]';
            } else {
                source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
            }
        }
        const anywhere = pattern.includes('/') ? '' : '(?:.*/)?';
        return new RegExp(`^${anywhere}${source}$`);
    }
}
