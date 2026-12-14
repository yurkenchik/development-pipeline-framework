import type { TestingMode } from './TestingMode.ts';

// ENG-FR-16 — one captured test run (.pipeline/evidence/<branch>/testing/runs/RUN-NNN.json — local, never committed, FW-DEC-16).
export interface RunRecord {
    readonly id: string;
    readonly at: string;
    readonly branch: string;
    readonly slice: string | null;
    readonly mode: TestingMode;
    readonly kind: 'slice' | 'full';
    readonly command: string;
    readonly exitCode: number;
    readonly passed: boolean;
    readonly outputTail: string;
    readonly head: string;
    readonly sliceTestHash: string | null;
}
