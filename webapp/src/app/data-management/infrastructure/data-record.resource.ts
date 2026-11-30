import { DataType, SourceContext } from '../domain/model/data-record.entity';

/** `DataRecord` de la API (`readings.recent` del dashboard). */
export interface DataRecordResource {
  id: string;
  cursor?: string | number;
  eventId: string;
  sourceContext: SourceContext;
  dataType: DataType;
  subjectId: string;
  occurredAt: string;
  recordedAt: string;
  payload: Record<string, unknown>;
}
