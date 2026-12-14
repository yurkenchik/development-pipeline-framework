// VAL-FR-02 — a `###` heading in §1 / §2 that carries no requirement ID (RC-02).
export interface DocHeading {
    readonly text: string;
    readonly line: number;
}
