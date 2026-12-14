// ENG-FR-18 — a malformed command line; exit code 2.
export class UsageError extends Error {
    public constructor(message: string) {
        super(message);
        this.name = 'UsageError';
    }
}
