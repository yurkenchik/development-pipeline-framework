import { spawnSync } from 'node:child_process';
import type { TestCommandRunner } from '../application/ports/TestCommandRunner.ts';
import type { CommandResult } from '../domain/CommandResult.ts';

const TAIL_LINES = 40;

// ENG-FR-16 — runs the profile's command through the shell, in the host root; keeps the last lines of output.
export class ShellTestCommandRunner implements TestCommandRunner {
    private readonly root: string;

    public constructor(hostRoot: string) {
        this.root = hostRoot;
    }

    public run(command: string): CommandResult {
        const result = spawnSync(command, { cwd: this.root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trimEnd().split('\n');
        return { exitCode: result.status ?? 1, outputTail: output.slice(-TAIL_LINES).join('\n') };
    }
}
