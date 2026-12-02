import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { apiUrl, toHttpParams } from '../../shared/infrastructure/base-api-endpoint';
import { CursorPage, mapPage } from '../../shared/infrastructure/cursor-page';
import { AttendanceRecord, EditableAttendanceStatus } from '../domain/model/attendance-record.entity';
import { MeetingRow, MyClassAttendance, SessionDetail, SessionSummary } from '../domain/model/class-session-views';
import { toDetail, toMeeting, toMyClassAttendance, toRecord, toSummary } from './academic.assemblers';
import {
  AttendanceRecordResource,
  MeetingResource,
  MyClassAttendanceResource,
  SessionDetailResource,
  SessionSummaryResource,
} from './academic.resources';

/**
 * `/class-sessions` (solo TEACHER: el administrador recibe 403). Todo es del docente que llama, identificado
 * por su token; las reglas de asistencia las aplica el backend.
 */
@Injectable({ providedIn: 'root' })
export class ClassSessionsApi {
  private readonly http = inject(HttpClient);
  private readonly base = apiUrl('/class-sessions');

  private url(...segments: string[]): string {
    return [this.base, ...segments.map((s) => encodeURIComponent(s))].join('/');
  }

  /** D1 · Mis clases de un día (por defecto, hoy según el reloj del campus). */
  mine(date?: string | null): Observable<SessionSummary[]> {
    return this.http
      .get<SessionSummaryResource[]>(this.url('mine'), { params: toHttpParams({ date }) })
      .pipe(map((list) => list.map(toSummary)));
  }

  /** D2 · La sesión con su roster. `404 SESSION_NOT_FOUND`, `403 NOT_YOUR_SESSION`. */
  detail(id: string): Observable<SessionDetail> {
    return this.http.get<SessionDetailResource>(this.url(id)).pipe(map(toDetail));
  }

  /** Polling de las marcas de una sesión (`after` = último `nextCursor`). */
  attendance(id: string, after: string | null): Observable<CursorPage<AttendanceRecord>> {
    return this.http
      .get<CursorPage<AttendanceRecordResource>>(this.url(id, 'attendance'), { params: toHttpParams({ after }) })
      .pipe(map((page) => mapPage(page, (r) => toRecord(r))));
  }

  /** Editar asistencia (motivo obligatorio, hasta 255). Crea la marca si el estudiante no tiene. */
  editAttendance(id: string, studentId: string, status: EditableAttendanceStatus, reason: string): Observable<AttendanceRecord> {
    return this.http
      .put<AttendanceRecordResource>(this.url(id, 'attendance', studentId), { status, reason })
      .pipe(map((r) => toRecord(r)));
  }

  /** Justificar (JUSTIFIED) con motivo. */
  justify(id: string, studentId: string, reason: string): Observable<AttendanceRecord> {
    return this.http
      .post<AttendanceRecordResource>(this.url(id, 'attendance', studentId, 'justify'), { reason })
      .pipe(map((r) => toRecord(r)));
  }

  /** Confirma los PENDING (PRESENT o LATE según su hora). `409 SESSION_NOT_STARTED`, `409 NOTHING_TO_CONFIRM`. */
  confirmPending(id: string): Observable<number> {
    return this.http.post<{ confirmed: number }>(this.url(id, 'confirm-pending'), {}).pipe(map((r) => r.confirmed));
  }

  /** D3 · Mis marcas en mis clases. */
  myAttendance(): Observable<MyClassAttendance[]> {
    return this.http.get<MyClassAttendanceResource[]>(this.url('attendance', 'mine')).pipe(map((list) => list.map(toMyClassAttendance)));
  }

  /** D4 · Reuniones y capacitaciones a las que estoy convocado. */
  myMeetings(): Observable<MeetingRow[]> {
    return this.http.get<MeetingResource[]>(this.url('meetings', 'mine')).pipe(map((list) => list.map(toMeeting)));
  }
}
