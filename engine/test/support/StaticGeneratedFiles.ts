import type { GeneratedFiles } from '../../src/application/ports/GeneratedFiles.ts';

// Test double for the GeneratedFiles port — reports whatever problems the test gives it.
export class StaticGeneratedFiles implements GeneratedFiles {
    private readonly found: ReadonlyArray<string>;

    public constructor(found: ReadonlyArray<string>) {
        this.found = found;
    }

    public problems(): ReadonlyArray<string> {
        return this.found;
    }
}
