import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve, basename } from 'node:path';

// ENG-FR-09 — a path as the host root sees it. Symlinks (macOS /var → /private/var) are resolved on both sides
// through the nearest existing folder, because the file about to be written usually doesn't exist yet.
export class HostPath {
    private readonly root: string;

    public constructor(root: string) {
        this.root = HostPath.real(resolve(root));
    }

    public relativeOf(cwd: string, target: string): string {
        return relative(this.root, HostPath.real(resolve(cwd, target))).replaceAll('\\', '/');
    }

    private static real(path: string): string {
        if (existsSync(path)) {
            return realpathSync(path);
        }
        const parent = dirname(path);
        return parent === path ? path : join(HostPath.real(parent), basename(path));
    }
}
