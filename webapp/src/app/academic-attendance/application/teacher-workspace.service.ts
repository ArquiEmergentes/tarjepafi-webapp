import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { AttendanceRecord, EditableAttendanceStatus } from '../domain/model/attendance-record.entity';
import { MeetingRow, MyClassAttendance, SessionDetail, SessionSummary } from '../domain/model/class-session-views';
import { ClassSessionsApi } from '../infrastructure/academic-api-endpoints';

export type TeacherResult<T> = { ok: true; value: T } | { ok: false; problem: ApiProblem };

/**
 * Casos de uso de las vistas del docente (D1–D4). La toma de asistencia por lectura, la confirmación al llegar
 * el docente, el cierre con ABSENT y las validaciones de edición las hace el backend; aquí solo se consultan
 * y se envían las acciones del docente.
 */
@Injectable({ providedIn: 'root' })
export class TeacherWorkspace {
  private readonly api = inject(ClassSessionsApi);

  /** D1 · Clases de un día (por defecto, hoy según el reloj del campus). */
  sessionsOn(date?: string | null): Promise<SessionSummary[]> {
    return firstValueFrom(this.api.mine(date));
  }

  /** D2 · Sesión con su roster. */
  sessionDetail(sessionId: string): Promise<SessionDetail> {
    return firstValueFrom(this.api.detail(sessionId));
  }

  /** D2 · Polling de marcas nuevas de la sesión. */
  attendancePage(sessionId: string, after: string | null) {
    return this.api.attendance(sessionId, after);
  }

  /** D3 · Mi asistencia docente. */
  myClassAttendance(): Promise<MyClassAttendance[]> {
    return firstValueFrom(this.api.myAttendance());
  }

  /** D4 · Mis reuniones. */
  myMeetings(): Promise<MeetingRow[]> {
    return firstValueFrom(this.api.myMeetings());
  }

  /** Editar asistencia de un estudiante con motivo (`PUT .../attendance/{studentId}`). */
  editAttendance(sessionId: string, studentId: string, status: EditableAttendanceStatus, reason: string): Promise<TeacherResult<AttendanceRecord>> {
    return this.run(this.api.editAttendance(sessionId, studentId, status, reason.trim()));
  }

  /** Justificar una falta o tardanza con motivo (`POST .../justify`). */
  justify(sessionId: string, studentId: string, reason: string): Promise<TeacherResult<AttendanceRecord>> {
    return this.run(this.api.justify(sessionId, studentId, reason.trim()));
  }

  /** Confirmar los PENDING que quedaron (`POST .../confirm-pending`). */
  confirmPending(sessionId: string): Promise<TeacherResult<number>> {
    return this.run(this.api.confirmPending(sessionId));
  }

  private async run<T>(call: Observable<T>): Promise<TeacherResult<T>> {
    try {
      return { ok: true, value: await firstValueFrom(call) };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }
}
