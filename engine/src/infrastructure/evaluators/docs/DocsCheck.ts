import type { EvaluationContext } from '../../../domain/EvaluationContext.ts';
import type { KindResult } from '../../../domain/KindResult.ts';
import type { DocsTree } from './DocsTree.ts';

// VAL-FR-04 / VAL-FR-05 — one documentation check over the branch's workspaces.
export type DocsCheck = (workspaces: ReadonlyArray<string>, tree: DocsTree, context: EvaluationContext) => KindResult;
