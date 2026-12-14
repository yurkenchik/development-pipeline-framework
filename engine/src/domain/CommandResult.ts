// ENG-FR-16 — a test command's exit code and the end of its output.
export interface CommandResult {
    readonly exitCode: number;
    readonly outputTail: string;
}
