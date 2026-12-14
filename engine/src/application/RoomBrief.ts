// HK-FR-06 / HK-FR-07 — the parts of a room brief the hooks put in front of the agent.
export interface RoomBrief {
    readonly purpose: string;
    readonly belongs: ReadonlyArray<string>;
}
