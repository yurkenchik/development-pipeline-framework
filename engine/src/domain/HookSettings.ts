import type { HookCommand } from './HookCommand.ts';
import { PipelineRefusal } from './PipelineRefusal.ts';

type Settings = Record<string, unknown>;
type HookGroup = { matcher?: string; hooks: Array<Record<string, unknown>> };

// HK-FR-09 — the four entries, in the order they are written and checked.
const ENTRIES: ReadonlyArray<{ readonly event: string; readonly argument: string; readonly matcher: string | null }> = [
    { event: 'SessionStart', argument: 'session-start', matcher: null },
    { event: 'UserPromptSubmit', argument: 'user-prompt-submit', matcher: null },
    { event: 'PreToolUse', argument: 'pre-tool-use', matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash' },
    { event: 'PostToolUse', argument: 'post-tool-use', matcher: 'Bash' },
];
// A hook handler is the pipeline's when it runs the engine's `hook <event>`, wherever the engine lives.
// DST-FR-05 — the committed shim every portable hook runs.
const SHIM = '.pipeline/bin/pipeline';
const PIPELINE_HOOK = /(?:cli\.ts["']?|\bpipeline)\s+hook\s+(pre-tool-use|post-tool-use|session-start|user-prompt-submit)\b/;

// HK-FR-09 — merges the pipeline's hook entries into a Claude Code settings object, and says what is missing.
// Pure: no file access; every other key and every other hook is kept as it was.
export class HookSettings {
    private readonly command: HookCommand;

    public constructor(command: HookCommand) {
        this.command = command;
    }

    // HK-FR-09-UNIT-TST-01 / 02 — earlier pipeline handlers are removed, then one fresh group per event is appended: idempotent.
    public merge(settings: Settings): Settings {
        const hooks = { ...this.hooksOf(settings, '.claude/settings.json') };
        for (const entry of ENTRIES) {
            const kept = this.groupsOf(hooks, entry.event).flatMap((group): Array<HookGroup> => {
                const others = group.hooks.filter((hook) => !this.isPipeline(hook));
                return others.length === 0 && group.hooks.length > 0 ? [] : [{ ...group, hooks: others }];
            });
            const ours: HookGroup = { ...(entry.matcher === null ? {} : { matcher: entry.matcher }), hooks: [{ type: 'command', command: this.command(entry.argument) }] };
            hooks[entry.event] = [...kept, ours];
        }
        return { ...settings, hooks };
    }

    // HK-FR-09-UNIT-TST-03 — empty when the four entries are in place, pointing at this engine, and hooks are not switched off.
    public problems(settings: Settings, local: Settings | null): Array<string> {
        const hooks = this.hooksOf(settings, '.claude/settings.json');
        const problems: Array<string> = [];
        for (const entry of ENTRIES) {
            const label = entry.matcher === null ? entry.event : `${entry.event} (${entry.matcher})`;
            const groups = this.groupsOf(hooks, entry.event);
            const wanted = this.command(entry.argument);
            const present = groups.some((group) => (entry.matcher === null || group.matcher === entry.matcher) && group.hooks.some((hook) => hook['command'] === wanted));
            if (present) {
                continue;
            }
            const elsewhere = groups.flatMap((group) => group.hooks).map((hook) => hook['command'])
                .find((command) => typeof command === 'string' && PIPELINE_HOOK.exec(command)?.[1] === entry.argument);
            problems.push(typeof elsewhere === 'string' && elsewhere !== wanted ? this.misplaced(label, elsewhere, wanted) : `${label}: missing`);
        }
        if (settings['disableAllHooks'] === true) {
            problems.push('disableAllHooks is on in .claude/settings.json');
        }
        if (local !== null && local['disableAllHooks'] === true) {
            problems.push('disableAllHooks is on in .claude/settings.local.json');
        }
        return problems;
    }

    // DST-FR-05 — a host with the shim still holding a machine-path entry from before it: say how to migrate.
    private misplaced(label: string, found: string, wanted: string): string {
        const machine = /^node\s+"[^"]*cli\.ts"/.exec(found)?.[0];
        if (machine !== undefined && wanted.includes(SHIM)) {
            return `${label}: uses a machine path (${machine} …) — run 'pipeline hooks install' to switch to ${SHIM}`;
        }
        return `${label}: points at another engine: ${found}`;
    }

    private isPipeline(hook: Record<string, unknown>): boolean {
        return typeof hook['command'] === 'string' && PIPELINE_HOOK.test(hook['command']);
    }

    private hooksOf(settings: Settings, file: string): Record<string, unknown> {
        const hooks = settings['hooks'];
        if (hooks === undefined) {
            return {};
        }
        if (typeof hooks !== 'object' || hooks === null || Array.isArray(hooks)) {
            throw new PipelineRefusal('invalid-settings', `${file}: "hooks" is not an object — fix it by hand, then install again.`);
        }
        return hooks as Record<string, unknown>;
    }

    private groupsOf(hooks: Record<string, unknown>, event: string): Array<HookGroup> {
        const groups = hooks[event];
        if (groups === undefined) {
            return [];
        }
        const valid = Array.isArray(groups) && groups.every((group: unknown) => typeof group === 'object' && group !== null && Array.isArray((group as HookGroup).hooks));
        if (!valid) {
            throw new PipelineRefusal('invalid-settings', `.claude/settings.json: hooks.${event} is not a list of { matcher, hooks: [...] } — fix it by hand, then install again.`);
        }
        return groups as Array<HookGroup>;
    }
}
