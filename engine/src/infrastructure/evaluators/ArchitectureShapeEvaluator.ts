import { readFileSync } from 'node:fs';
import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { DocsFinder } from './DocsFinder.ts';

const REQUIRED_SECTIONS: ReadonlyArray<string> = ['Context map', 'Design inventory', 'Composition root', 'Cross-cutting placement', 'Architecture decisions'];

// ENG-FR-12 · AR-20 — an architecture doc exists in the template's shape, every required section filled (no placeholders).
export class ArchitectureShapeEvaluator implements CheckEvaluator {
    public readonly constraintId = 'AR-20';
    public readonly kind: CheckKind = 'evidence';
    private readonly docs = new DocsFinder();

    public evaluate(context: EvaluationContext): KindResult {
        const docs = this.docs.find(context.hostRoot, context.docsHome, 'ARCHITECTURE.md');
        if (docs.length === 0) {
            return { verdict: 'GateFailed', detail: 'no ARCHITECTURE.md under the docs home' };
        }
        const gaps = docs.flatMap((path) => this.gaps(readFileSync(path, 'utf8')).map((gap) => `${gap}`));
        return gaps.length === 0 ? { verdict: 'GatePassed', detail: '' } : { verdict: 'GateFailed', detail: `missing or empty: ${[...new Set(gaps)].join(', ')}` };
    }

    private gaps(markdown: string): Array<string> {
        const sections = markdown.split(/^## /m).slice(1);
        return REQUIRED_SECTIONS.filter((name) => {
            const section = sections.find((body) => body.toLowerCase().includes(name.toLowerCase()) && (body.split('\n')[0] ?? '').toLowerCase().includes(name.toLowerCase()));
            if (section === undefined) {
                return true;
            }
            const content = section.split('\n').slice(1).join('\n').replace(/<!--[\s\S]*?-->/g, '').trim();
            return content.length === 0 || content.includes('{{');
        });
    }
}
