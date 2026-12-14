// ENG-FR-09 — which rule of ROOMS.md §2 decided a path. HK-FR-02 adds the two answers given before a run exists.
export type WriteCategory =
    | 'outside-host'
    | 'never-writable'
    | 'run-complete'
    | 'run-not-open'
    | 'always-writable'
    | 'evidence'
    | 'fragment'
    | 'test'
    | 'production'
    | 'other'
    | 'no-run'
    | 'no-work-branch';
