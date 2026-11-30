import { BaseAssembler } from '../../shared/infrastructure/base-assembler';
import { DataRecord } from '../domain/model/data-record.entity';
import { DataRecordResource } from './data-record.resource';

export class DataRecordAssembler implements BaseAssembler<DataRecord, DataRecordResource> {
  toEntityFromResource(r: DataRecordResource): DataRecord {
    return new DataRecord({
      id: r.id,
      eventId: r.eventId,
      sourceContext: r.sourceContext,
      dataType: r.dataType,
      subjectId: r.subjectId,
      occurredAt: r.occurredAt,
      recordedAt: r.recordedAt,
      payload: r.payload ?? {},
    });
  }
}
