import type { HookInput } from './HookInput.ts';

// HK-FR-01 / HK-FR-03 — reads the harness JSON; anything malformed throws, and the hook refuses.
export class HookInputParser {
    public parse(raw: string): HookInput {
        const input = JSON.parse(raw) as Record<string, unknown>;
        const { cwd, tool_name: toolName, tool_input: toolInput, tool_use_id: toolUseId } = input;
        if (typeof cwd !== 'string' || typeof toolName !== 'string' || typeof toolInput !== 'object' || toolInput === null) {
            throw new Error('expected cwd, tool_name and tool_input');
        }
        return { cwd, toolName, toolInput: toolInput as Record<string, unknown>, toolUseId: typeof toolUseId === 'string' ? toolUseId : '' };
    }
}
