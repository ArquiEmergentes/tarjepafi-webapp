import { AttendanceCounts, Course } from '../domain/model/academic-catalog.entities';
import { AttendanceRecord } from '../domain/model/attendance-record.entity';
import { MeetingRow, MyClassAttendance, SessionDetail, SessionSummary } from '../domain/model/class-session-views';
import { Session } from '../domain/model/session.entity';
import {
  AttendanceRecordResource,
  CourseResource,
  MeetingResource,
  MyClassAttendanceResource,
  SessionDetailResource,
  SessionResource,
  SessionSummaryResource,
} from './academic.resources';

const EMPTY_COUNTS: AttendanceCounts = { pending: 0, present: 0, late: 0, absent: 0, justified: 0, unmarked: 0, total: 0 };

export function toCourse(r: CourseResource | null | undefined): Course | null {
  return r ? new Course({ ...r, section: r.section ?? null }) : null;
}

export function toSession(r: SessionResource): Session {
  return new Session({ ...r, scheduleId: r.scheduleId ?? null });
}

export function toRecord(r: AttendanceRecordResource): AttendanceRecord;
export function toRecord(r: AttendanceRecordResource | null | undefined): AttendanceRecord | null;
export function toRecord(r: AttendanceRecordResource | null | undefined): AttendanceRecord | null {
  if (!r) return null;
  return new AttendanceRecord({
    ...r,
    cursor: String(r.cursor ?? ''),
    tapEventId: r.tapEventId ?? null,
    checkInAt: r.checkInAt ?? null,
    checkOutAt: r.checkOutAt ?? null,
    durationMinutes: r.durationMinutes ?? null,
    confirmedAt: r.confirmedAt ?? null,
    modifiedBy: r.modifiedBy ?? null,
    modifiedAt: r.modifiedAt ?? null,
    editReason: r.editReason ?? null,
  });
}

export function toSummary(r: SessionSummaryResource): SessionSummary {
  return {
    session: toSession(r.session),
    course: toCourse(r.course),
    teacherRecord: toRecord(r.teacherRecord),
    counts: { ...EMPTY_COUNTS, ...(r.counts ?? {}) },
  };
}

export function toDetail(r: SessionDetailResource): SessionDetail {
  return {
    ...toSummary(r),
    roster: (r.roster ?? []).map((row) => ({ ...row, record: toRecord(row.record) })),
  };
}

export function toMyClassAttendance(r: MyClassAttendanceResource): MyClassAttendance {
  return { record: toRecord(r.record), session: toSession(r.session), course: toCourse(r.course) };
}

export function toMeeting(r: MeetingResource): MeetingRow {
  return { session: toSession(r.session), record: toRecord(r.record) };
}
