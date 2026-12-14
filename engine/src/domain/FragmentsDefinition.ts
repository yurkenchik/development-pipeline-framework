import type { FragmentException } from './FragmentException.ts';
import type { RoomId } from './RoomId.ts';

// ENG-FR-09 — rooms.json fragments: who writes which documentation fragment.
export interface FragmentsDefinition {
    readonly owners: Readonly<Record<string, ReadonlyArray<RoomId>>>;
    readonly alwaysWritable: ReadonlyArray<string>;
    // VAL-FR-05 · DM-05 — room → fragments it must leave ('A|B' = either).
    readonly due: Readonly<Record<string, ReadonlyArray<string> | string>>;
    readonly exceptions: ReadonlyArray<FragmentException>;
}
