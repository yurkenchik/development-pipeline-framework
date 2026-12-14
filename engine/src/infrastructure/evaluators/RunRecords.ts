import type { EvaluationContext } from '../../domain/EvaluationContext.ts';
import type { RunRecord } from '../../domain/RunRecord.ts';
import { FileRunRecordStore } from '../FileRunRecordStore.ts';

// Reads the branch's engine-captured run records, by ID.
export class RunRecords {
    public byId(context: EvaluationContext): Map<string, RunRecord> {
        return new Map(new FileRunRecordStore(context.hostRoot).list(context.branchSlug).map((record) => [record.id, record]));
    }

    public all(context: EvaluationContext): ReadonlyArray<RunRecord> {
        return new FileRunRecordStore(context.hostRoot).list(context.branchSlug);
    }
}
