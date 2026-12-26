// SKL-BR-03 — the engine's top-level commands and, where a sub-word is a fixed word, the ones it takes.
// null: no fixed sub-word. The skills test checks every `pipeline …` a skill names against this list.
export const COMMANDS: Readonly<Record<string, ReadonlyArray<string> | null>> = {
    init: null, status: null, advance: null, escape: null,
    park: ['take', 'drop'],
    'can-write': null, gate: null, judge: null, resolve: null, approve: null,
    slice: ['start'], test: null, align: null,
    hooks: ['install'], drift: null,
    hook: ['pre-tool-use', 'post-tool-use', 'session-start', 'user-prompt-submit'],
    check: null, ci: null, setup: null, upgrade: null, notices: null,
    githooks: ['install'], githook: ['pre-commit', 'commit-msg', 'pre-push'],
};
