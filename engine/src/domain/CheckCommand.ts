// OP-V1 · VAL-FR-07 — one row of pipeline.profile §7: the host's command that decides these constraints (exit 0 = passed).
export interface CheckCommand {
    readonly constraints: ReadonlyArray<string>;
    readonly command: string;
}
