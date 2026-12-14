import type { Clock } from '../../src/application/ports/Clock.ts';

// Test double for the Clock port — time moves only when a test says so.
export class FixedClock implements Clock {
    private current: string;

    public constructor(start: string) {
        this.current = start;
    }

    public now(): string {
        return this.current;
    }

    public set(isoTimestamp: string): void {
        this.current = isoTimestamp;
    }
}
