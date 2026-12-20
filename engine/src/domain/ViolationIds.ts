import { PipelineRefusal } from './PipelineRefusal.ts';

const ONE = /^VIO-(\d+)$/;
const RANGE = /^VIO-(\d+)\.\.(?:VIO-)?(\d+)$/;
const MOST = 1000;

// G3 — the violation IDs one human resolution covers: `VIO-036`, `VIO-036..VIO-113` (or `VIO-036..113`), several of
// either, space- or comma-separated. Expanded in order, each once; a range is capped so a typo cannot cover thousands.
export class ViolationIds {
    public static expand(args: ReadonlyArray<string>): Array<string> {
        const ids: Array<string> = [];
        for (const token of args.flatMap((arg) => arg.split(',')).map((part) => part.trim()).filter((part) => part.length > 0)) {
            const one = ONE.exec(token);
            const range = RANGE.exec(token);
            if (one !== null) {
                ids.push(token);
            } else if (range !== null) {
                const width = (range[1] as string).length;
                const from = Number(range[1]);
                const to = Number(range[2]);
                if (to < from || to - from + 1 > MOST) {
                    throw new PipelineRefusal('bad-violation-range', `${token}: a range runs low to high and covers at most ${MOST} violations.`);
                }
                for (let number = from; number <= to; number += 1) {
                    ids.push(`VIO-${String(number).padStart(width, '0')}`);
                }
            } else {
                throw new PipelineRefusal('bad-violation-range', `${token} is not VIO-NNN or VIO-NNN..VIO-NNN.`);
            }
        }
        return [...new Set(ids)];
    }

    public static isList(args: ReadonlyArray<string>): boolean {
        return args.length > 0 && args.every((arg) => arg.split(',').every((part) => part.trim().length === 0 || ONE.test(part.trim()) || RANGE.test(part.trim())));
    }
}
