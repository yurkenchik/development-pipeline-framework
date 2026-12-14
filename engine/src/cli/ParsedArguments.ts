// ENG-FR-18 — a command, its positional arguments and its --flags.
export interface ParsedArguments {
    readonly command: string | null;
    readonly positionals: ReadonlyArray<string>;
    readonly options: ReadonlyMap<string, string>;
    readonly flags: ReadonlySet<string>;
}
