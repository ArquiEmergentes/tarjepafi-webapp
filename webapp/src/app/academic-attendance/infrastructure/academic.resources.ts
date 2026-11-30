import { AttendanceCounts, CourseProps } from '../domain/model/academic-catalog.entities';
import { AttendanceRecordProps } from '../domain/model/attendance-record.entity';
import { SessionProps } from '../domain/model/session.entity';

export type CourseResource = Omit<CourseProps, 'section'> & { section?: string | null };
export type SessionResource = SessionProps;
export type AttendanceRecordResource = Omit<AttendanceRecordProps, 'cursor'> & { cursor: string | number };

export interface SessionSummaryResource {
  session: SessionResource;
  course: CourseResource | null;
  teacherRecord: AttendanceRecordResource | null;
  counts: AttendanceCounts;
}

export interface SessionDetailResource extends SessionSummaryResource {
  roster: { cardHolderId: string; fullName: string; code: string; record: AttendanceRecordResource | null }[];
}

export interface MyClassAttendanceResource {
  record: AttendanceRecordResource;
  session: SessionResource;
  course: CourseResource | null;
}

export interface MeetingResource {
  session: SessionResource;
  record: AttendanceRecordResource | null;
}
