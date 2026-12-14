// ENG-FR-02 — time is injected, never read from the system inside the core (ARC-123).
export interface Clock {
    now(): string;
}
