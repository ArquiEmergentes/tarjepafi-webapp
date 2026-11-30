import { LocalDateTime } from '../../../shared/domain/date-time';

export type IncidentType =
  | 'CONNECTIVITY_FAILURE'
  | 'READ_ERROR'
  | 'DEVICE_OFFLINE'
  | 'CONFIGURATION_ERROR'
  | 'HARDWARE_FAILURE';

export interface IncidentProps {
  id: string;
  readerId: string;
  type: IncidentType | string;
  detectedAt: LocalDateTime;
  description: string;
  resolvedAt: LocalDateTime | null;
}

/** Incidencia de un lector. La abre el backend; el administrador la marca como resuelta. */
export class Incident {
  readonly id: string;
  readonly readerId: string;
  readonly type: IncidentType | string;
  readonly detectedAt: LocalDateTime;
  readonly description: string;
  readonly resolvedAt: LocalDateTime | null;

  constructor(props: IncidentProps) {
    this.id = props.id;
    this.readerId = props.readerId;
    this.type = props.type;
    this.detectedAt = props.detectedAt;
    this.description = props.description;
    this.resolvedAt = props.resolvedAt;
  }

  isOpen(): boolean {
    return this.resolvedAt === null;
  }
}
