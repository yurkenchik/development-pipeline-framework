import type { CheckEvaluator } from '../../application/ports/CheckEvaluator.ts';
import type { CheckKind } from '../../domain/CheckKind.ts';
import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { KindResult } from '../../domain/KindResult.ts';
import { scopeOf } from '../../domain/EvaluationContext.ts';
import { DocsTree } from './docs/DocsTree.ts';

const REQUIRED_SECTIONS: ReadonlyArray<string> = ['Context map', 'Design inventory', 'Composition root', 'Cross-cutting placement', 'Architecture decisions'];

// ENG-FR-12 · AR-20 — an architecture doc exists in the template's shape, every required section filled (no placeholders).
// B9 — read in the workspaces the run changed, as the other AR checks do: another feature's draft is not this run's gap.
export class ArchitectureShapeEvaluator implements CheckEvaluator {
    public readonly constraintId = 'AR-20';
    public readonly kind: CheckKind = 'evidence';

    public evaluate(context: EvaluationContext): KindResult {
        if (context.docsHome === null) {
            return { verdict: 'GateFailed', detail: 'pipeline.profile names no Documentation home' };
        }
        const tree = new DocsTree(context.hostRoot, context.docsHome, scopeOf(context));
        const docs = tree.branchWorkspaces().flatMap((workspace) => tree.read(`${workspace}/ARCHITECTURE.md`) ?? []);
        if (docs.length === 0) {
            return { verdict: 'GateFailed', detail: `no ARCHITECTURE.md under ${tree.home}/ changed on this branch (since its merge-base with ${tree.base})` };
        }
        const gaps = docs.flatMap((text) => this.gaps(text));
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
