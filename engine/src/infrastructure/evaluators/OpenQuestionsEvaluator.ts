import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';

// ENG-FR-12 · RC-06 — open-questions.md lists every open question; each is `resolved` or `deferred (owner, date)`.
export class OpenQuestionsEvaluator implements CheckEvaluator {
    public readonly constraintId = 'RC-06';
    public readonly kind: CheckKind = 'evidence';

    public evaluate(context: EvaluationContext): KindResult {
        const relative = join('.pipeline', 'evidence', context.branchSlug, 'requirements-compliance', 'open-questions.md');
        const path = join(context.hostRoot, relative);
        if (!existsSync(path)) {
            return { verdict: 'GateFailed', detail: `${relative} missing` };
        }
        const items = readFileSync(path, 'utf8').split('\n').filter((line) => this.isItem(line));
        const undecided = items.filter((line) => !/\bresolved\b|\bdeferred \(/i.test(line));
        if (undecided.length > 0) {
            return { verdict: 'GateFailed', detail: `${undecided.length} question(s) with no disposition (resolved / deferred (owner, date))` };
        }
        return { verdict: 'GatePassed', detail: `${items.length} question(s), all dispositioned` };
    }

    private isItem(line: string): boolean {
        const trimmed = line.trim();
        if (/^[-*] /.test(trimmed)) {
            return true;
        }
        return trimmed.startsWith('|') && !/^\|[\s|:-]+\|$/.test(trimmed) && !/^\|\s*(ID|#|Question)\s*\|/i.test(trimmed);
    }
}
