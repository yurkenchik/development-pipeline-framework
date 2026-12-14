import type { RequirementsDocument } from '../../domain/RequirementsDocument.ts';

// VAL-FR-01 — a requirements doc and its host-relative path.
export interface RequirementsDocFile {
    readonly path: string;
    readonly doc: RequirementsDocument;
}
