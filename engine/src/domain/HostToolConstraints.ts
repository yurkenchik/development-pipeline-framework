// OP-V1 · VAL-FR-07 / VAL-FR-10 — the mechanical parts the host's own tools decide (ArchUnit, dependency-cruiser, ESLint, …),
// with the milestone each belongs to. RS-01 requires a pipeline.profile §7 command for every one whose milestone is active.
export const HOST_TOOL_CONSTRAINTS: ReadonlyArray<{ readonly id: string; readonly milestone: number }> = [
    { id: 'AR-01', milestone: 3 },
    { id: 'AR-03', milestone: 3 },
    { id: 'AR-05', milestone: 3 },
    { id: 'TS-06', milestone: 5 },
    { id: 'TS-12', milestone: 5 },
    { id: 'TS-13', milestone: 5 },
    { id: 'TS-14', milestone: 5 },
    { id: 'TS-15', milestone: 5 },
    { id: 'TS-18', milestone: 5 },
    { id: 'TS-26', milestone: 5 },
    { id: 'TS-27', milestone: 5 },
    { id: 'TS-29', milestone: 5 },
    { id: 'TS-31', milestone: 5 },
];
