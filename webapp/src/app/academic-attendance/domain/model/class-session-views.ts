import { AttendanceCounts, Course } from './academic-catalog.entities';
import { AttendanceRecord } from './attendance-record.entity';
import { Session } from './session.entity';

/** D1 · Una clase del día (`GET /class-sessions/mine?date=`). */
export interface SessionSummary {
  session: Session;
  course: Course | null;
  /** Marca del docente (llegada, salida, duración), o null si aún no marcó. */
  teacherRecord: AttendanceRecord | null;
  counts: AttendanceCounts;
}

/** Fila del roster: un matriculado con su marca, o null si no tiene. */
export interface RosterRow {
  cardHolderId: string;
  fullName: string;
  code: string;
  record: AttendanceRecord | null;
}

/** D2 · Sesión con su roster (`GET /class-sessions/{id}`). */
export interface SessionDetail extends SessionSummary {
  roster: RosterRow[];
}

/** D3 · Mi asistencia en una clase (`GET /class-sessions/attendance/mine`). */
export interface MyClassAttendance {
  record: AttendanceRecord;
  session: Session;
  course: Course | null;
}

/** D4 · Reunión o capacitación (`GET /class-sessions/meetings/mine`). */
export interface MeetingRow {
  session: Session;
  record: AttendanceRecord | null;
}
