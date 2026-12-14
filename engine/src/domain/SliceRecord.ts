// ENG-FR-16 — one requirement's Blue → Red → Green cycle (FW-DEC-17), as kept in the state.
export interface SliceRecord {
    readonly id: string;
    readonly startedAt: string;
    readonly requirementHash: string | null;
    readonly redRunId: string | null;
    readonly redTestHash: string | null;
    readonly greenRunId: string | null;
    readonly fullRunId: string | null;
    readonly doneAt: string | null;
    readonly reproImpossible: boolean;
}
