import type { CommandResult } from '../../domain/CommandResult.ts';

// ENG-FR-16 — runs the profile's slice / full-suite command in the host.
export interface TestCommandRunner {
    run(command: string): CommandResult;
}
