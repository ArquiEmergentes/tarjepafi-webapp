import { toDetail, toMyClassAttendance, toRecord, toSummary } from '../../infrastructure/academic.assemblers';
import { AttendanceRecordResource, SessionResource } from '../../infrastructure/academic.resources';

const session: SessionResource = {
  id: 'ses-02-7', type: 'CLASS', scheduleId: 'sch-02', title: 'Aplicaciones Web · SW51', spaceId: 'sp-a301', date: '2026-10-07',
  scheduledStart: '2026-10-07T10:00:00', scheduledEnd: '2026-10-07T11:30:00', toleranceMinutes: 10, status: 'IN_PROGRESS',
};
const course = { id: 'crs-01', code: '1ASI0728', name: 'Aplicaciones Web', subject: 'Desarrollo de Software', section: 'SW51' };
const record = (over: Partial<AttendanceRecordResource> = {}): AttendanceRecordResource => ({
  id: 'att-1', cursor: 27, tapEventId: 'evt-1', sessionId: 'ses-02-7', cardHolderId: 'ch-u202312966', role: 'STUDENT',
  checkInAt: '2026-10-07T09:55:00', checkOutAt: null, durationMinutes: null, status: 'PRESENT', confirmedAt: '2026-10-07T10:01:00',
  source: 'NFC', modifiedBy: null, modifiedAt: null, editReason: null, ...over,
});

describe('Asistencia (desde la API)', () => {
  it('convierte una clase del día con su curso, sección y conteos', () => {
    const s = toSummary({
      session, course, teacherRecord: record({ role: 'TEACHER', cardHolderId: 'ch-d0001' }),
      counts: { pending: 0, present: 1, late: 0, absent: 0, justified: 0, unmarked: 19, total: 20 },
    });
    expect(s.session.timeRange()).toBe('10:00–11:30');
    expect(s.course?.section).toBe('SW51');
    expect(s.teacherRecord?.role).toBe('TEACHER');
    expect(s.counts.present).toBe(1);
  });

  it('completa con ceros los conteos que no vienen', () => {
    const s = toSummary({ session, course: null, teacherRecord: null, counts: { present: 2 } as never });
    expect(s.counts).toEqual({ pending: 0, present: 2, late: 0, absent: 0, justified: 0, unmarked: 0, total: 0 });
    expect(s.course).toBeNull();
  });

  it('el roster trae null para quien no tiene marca', () => {
    const d = toDetail({
      session, course, teacherRecord: null, counts: { pending: 0, present: 1, late: 0, absent: 0, justified: 0, unmarked: 1, total: 2 },
      roster: [
        { cardHolderId: 'ch-1', fullName: 'Ana', code: 'U1', record: record() },
        { cardHolderId: 'ch-2', fullName: 'Bruno', code: 'U2', record: null },
      ],
    });
    expect(d.roster[0].record?.attended()).toBe(true);
    expect(d.roster[1].record).toBeNull();
  });

  it('acepta el estado JUSTIFIED y la edición del docente', () => {
    const r = toRecord(record({ status: 'JUSTIFIED', source: 'TEACHER_EDIT', editReason: 'Certificado medico' }));
    expect(r.status).toBe('JUSTIFIED');
    expect(r.attended()).toBe(false);
    expect(r.wasEditedByTeacher()).toBe(true);
    expect(r.cursor).toBe('27');
  });

  it('mi asistencia docente trae la duración que calculó el backend', () => {
    const row = toMyClassAttendance({ record: record({ role: 'TEACHER', checkOutAt: '2026-10-07T11:24:00', durationMinutes: 80 }), session, course });
    expect(row.record.durationMinutes).toBe(80);
    expect(row.session.punctualUntil()).toBe('2026-10-07T10:10:00');
  });
});
