import type { ShellWatchResult } from '../application/ShellWatchResult.ts';

// HK-FR-05 — the report the agent sees after a Bash command wrote outside the room. Null when there is nothing to say.
export class ShellWatchPrinter {
    public format(result: ShellWatchResult): string | null {
        if (result.unchecked) {
            return 'Pipeline couldn\'t check what this command changed (no before-snapshot was taken). Tell the human.';
        }
        if (result.refused.length === 0) {
            return null;
        }
        if (result.violations.length === 0) {
            const lines = result.refused.map((decision) => `  ${decision.path} — ${decision.reason}`);
            return ['Pipeline: this command wrote what the pipeline refuses, and there is no run to record it in:', ...lines, 'Tell the human; restore these files.'].join('\n');
        }
        const lines = result.violations.map((violation) => `  ${violation.id} ${violation.path} — ${violation.reason}`);
        const commands = result.violations.map((violation) => `  pipeline resolve ${violation.id} --as passed --reason "<what was done>"`);
        return [
            'Pipeline: this command wrote outside the room. Recorded as violations:',
            ...lines,
            "'pipeline advance' is refused until the human restores or accepts each change and runs, in their own terminal:",
            ...commands,
            'Do not write these paths again; tell the human what happened.',
        ].join('\n');
    }
}
