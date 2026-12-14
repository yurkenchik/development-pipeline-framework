import type { Clock } from '../application/ports/Clock.ts';

// ENG-FR-02 — the real clock, injected at the composition root only.
export class SystemClock implements Clock {
    public now(): string {
        return new Date().toISOString();
    }
}
