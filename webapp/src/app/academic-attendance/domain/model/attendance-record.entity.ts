import { LocalDateTime } from '../../../shared/domain/date-time';

export type AttendanceStatus = 'PENDING' | 'PRESENT' | 'LATE' | 'ABSENT' | 'JUSTIFIED';
export type AttendanceRole = 'STUDENT' | 'TEACHER';
export type AttendanceSource = 'NFC' | 'TEACHER_EDIT' | 'SYSTEM';
/** Estados que el docente elige al editar (para justificar hay un botón propio). */
export type EditableAttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT';

/** Largo máximo del motivo según la API (`reason`, hasta 255). */
export const EDIT_REASON_MAX_LENGTH = 255;

export interface AttendanceRecordProps {
  id: string;
  /** Posición en la lista por cursor; un registro que cambia conserva su cursor. */
  cursor: string;
  tapEventId: string | null;
  sessionId: string;
  cardHolderId: string;
  role: AttendanceRole;
  checkInAt: LocalDateTime | null;
  checkOutAt: LocalDateTime | null;
  durationMinutes: number | null;
  status: AttendanceStatus | string;
  confirmedAt: LocalDateTime | null;
  source: AttendanceSource | string;
  modifiedBy: string | null;
  modifiedAt: LocalDateTime | null;
  editReason: string | null;
}

/**
 * Marca de asistencia tal como la devuelve la API. PRESENT/LATE, la confirmación de los PENDING, la duración
 * y los ABSENT del cierre los calcula el backend.
 */
export class AttendanceRecord {
  readonly id: string;
  readonly cursor: string;
  readonly tapEventId: string | null;
  readonly sessionId: string;
  readonly cardHolderId: string;
  readonly role: AttendanceRole;
  readonly checkInAt: LocalDateTime | null;
  readonly checkOutAt: LocalDateTime | null;
  readonly durationMinutes: number | null;
  readonly status: AttendanceStatus | string;
  readonly confirmedAt: LocalDateTime | null;
  readonly source: AttendanceSource | string;
  readonly modifiedBy: string | null;
  readonly modifiedAt: LocalDateTime | null;
  readonly editReason: string | null;

  constructor(props: AttendanceRecordProps) {
    this.id = props.id;
    this.cursor = props.cursor;
    this.tapEventId = props.tapEventId;
    this.sessionId = props.sessionId;
    this.cardHolderId = props.cardHolderId;
    this.role = props.role;
    this.checkInAt = props.checkInAt;
    this.checkOutAt = props.checkOutAt;
    this.durationMinutes = props.durationMinutes;
    this.status = props.status;
    this.confirmedAt = props.confirmedAt;
    this.source = props.source;
    this.modifiedBy = props.modifiedBy;
    this.modifiedAt = props.modifiedAt;
    this.editReason = props.editReason;
  }

  isPending(): boolean {
    return this.status === 'PENDING';
  }

  /** Asistió (presente o tarde). */
  attended(): boolean {
    return this.status === 'PRESENT' || this.status === 'LATE';
  }

  wasEditedByTeacher(): boolean {
    return this.source === 'TEACHER_EDIT';
  }
}
