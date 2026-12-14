// ENG-FR-18 — 0 done / allowed / passed · 1 refused / not passed · 2 usage or configuration error.
export const ExitCode = {
    Done: 0,
    Refused: 1,
    UsageError: 2,
} as const;

export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode];
