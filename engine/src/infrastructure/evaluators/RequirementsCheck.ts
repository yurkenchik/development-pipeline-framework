import type { KindResult } from '../../domain/KindResult.ts';
import type { RequirementsDocFile } from './RequirementsDocFile.ts';
import type { RequirementsWorkspace } from './RequirementsWorkspace.ts';

// VAL-FR-01..03 — one requirements check: the branch's docs (already in template shape) → a verdict.
export type RequirementsCheck = (docs: ReadonlyArray<RequirementsDocFile>, workspace: RequirementsWorkspace) => KindResult;
