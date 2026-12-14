import type { RefusalCode } from './RefusalCode.ts';

// ENG-FR-18 — the engine said no. Maps to exit code 1 (or 2 for configuration codes, decided by the CLI).
export class PipelineRefusal extends Error {
    public readonly code: RefusalCode;

    public constructor(code: RefusalCode, message: string) {
        super(message);
        this.name = 'PipelineRefusal';
        this.code = code;
    }
}
