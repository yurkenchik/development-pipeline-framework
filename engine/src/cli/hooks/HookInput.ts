// HK-FR-01 — the part of the harness's hook JSON the pipeline reads.
export interface HookInput {
    readonly cwd: string;
    readonly toolName: string;
    readonly toolInput: Record<string, unknown>;
    readonly toolUseId: string;
}
