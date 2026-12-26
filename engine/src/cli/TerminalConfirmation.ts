import { readSync, writeSync } from 'node:fs';
import { isatty } from 'node:tty';
import type { ApprovalReview } from '../application/ApprovalReview.ts';
import type { HumanConfirmation } from '../application/ports/HumanConfirmation.ts';
import { ApprovalPrinter } from './ApprovalPrinter.ts';

const STDIN = 0;
const STDERR = 2;

// ENG-FR-20 — y / n from a real terminal. It asks on stderr, so stdout stays the command's result (--json).
export class TerminalConfirmation implements HumanConfirmation {
    public available(): boolean {
        return isatty(STDIN) && isatty(STDERR);
    }

    public confirm(review: ApprovalReview): boolean {
        writeSync(STDERR, `${new ApprovalPrinter().review(review)}\n`);
        for (;;) {
            writeSync(STDERR, 'Approve? (y/n) ');
            const answer = this.line();
            if (answer === null || /^no?$/i.test(answer)) {
                return false;
            }
            if (/^y(es)?$/i.test(answer)) {
                return true;
            }
        }
    }

    // One line; null when the terminal closed.
    private line(): string | null {
        const buffer = Buffer.alloc(1024);
        let text = '';
        while (!text.includes('\n')) {
            const read = this.read(buffer);
            if (read === 0) {
                return null;
            }
            text += buffer.toString('utf8', 0, read);
        }
        return text.trim();
    }

    // A terminal left in non-blocking mode answers EAGAIN until something is typed.
    private read(buffer: Buffer): number {
        for (;;) {
            try {
                return readSync(STDIN, buffer);
            } catch (error: unknown) {
                if ((error as NodeJS.ErrnoException).code !== 'EAGAIN') {
                    throw error;
                }
                Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
            }
        }
    }
}
