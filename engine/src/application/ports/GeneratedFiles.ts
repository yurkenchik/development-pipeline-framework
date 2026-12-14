// CI-FR-04 — the generated files CI depends on are current: the framework's constraints.json and registry,
// and the host's .pipeline/registry.json snapshot of that registry. Each problem is one line.
export interface GeneratedFiles {
    problems(): ReadonlyArray<string>;
}
