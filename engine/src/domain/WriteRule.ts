// ENG-FR-09 — one row of rooms.json writeTable (ROOMS.md §2).
export interface WriteRule {
    readonly test: boolean;
    readonly production: boolean;
    readonly other: boolean;
    readonly note?: string;
}
