// HK-FR-01 — what a hook command hands back to the harness: exit 0 lets the call through, exit 2 blocks it and
// feeds stderr to the agent (blocking even if a JSON body said otherwise).
export interface HookReply {
    readonly exitCode: 0 | 2;
    readonly stdout: string;
    readonly stderr: string;
}
