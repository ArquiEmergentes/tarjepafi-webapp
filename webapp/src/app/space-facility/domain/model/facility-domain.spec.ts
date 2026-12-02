import { AccessRecordAssembler } from '../../infrastructure/facility-api-endpoints';
import { ReservationAssembler } from '../../infrastructure/reservations-api-endpoint';
import { SpaceAssembler } from '../../infrastructure/space.assembler';

describe('Space & Facility (desde la API)', () => {
  it('un espacio con reserva obligatoria y estado OCCUPIED se lee sin romperse', () => {
    const s = new SpaceAssembler().toEntityFromResource({
      id: 'sp-cub-l01', code: 'CUB-L01', name: 'Cubículo L01', type: 'STUDY_CUBICLE', building: 'L', floor: 1, capacity: 1,
      status: 'OCCUPIED', accessPolicy: 'RESERVATION_REQUIRED', allowedRoles: undefined as never,
    });
    expect(s.requiresReservation()).toBe(true);
    expect(s.isInMaintenance()).toBe(false);
    expect(s.allowedRoles).toEqual([]);
  });

  it('solo una reserva CONFIRMED muestra el botón de cancelar', () => {
    const base = {
      id: 'res-1', reservationCode: 'RES-2026-04872', spaceId: 'sp-cub-l01', cardHolderId: 'ch-u202312966',
      startTime: '2026-10-07T11:00:00', endTime: '2026-10-07T12:00:00', checkInWindowEnd: '2026-10-07T11:10:00',
      checkedInAt: undefined as never, createdAt: '2026-10-07T09:50:00',
    };
    const assembler = new ReservationAssembler();
    expect(assembler.toEntityFromResource({ ...base, status: 'CONFIRMED' }).isConfirmed()).toBe(true);
    const checkedIn = assembler.toEntityFromResource({ ...base, status: 'CHECKED_IN', checkedInAt: '2026-10-07T11:04:00' });
    expect(checkedIn.isConfirmed()).toBe(false);
    expect(checkedIn.checkedInAt).toBe('2026-10-07T11:04:00');
    expect(assembler.toEntityFromResource({ ...base, status: 'FORFEITED' }).checkedInAt).toBeNull();
  });

  it('un registro de acceso trae su cursor como texto y los motivos nuevos de reservas', () => {
    const r = new AccessRecordAssembler().toEntityFromResource({
      id: 'acc-1', cursor: 121, tapEventId: 'evt-1', cardUid: '01:02:03:04', credentialId: 'cred-001', cardHolderId: 'ch-u202312966',
      spaceId: 'sp-cub-l01', readerId: 'RDR-K-003', accessType: 'SPACE_ACCESS', decision: 'DENIED', denialReason: 'NO_RESERVATION',
      attemptedAt: '2026-10-07T10:00:00',
    });
    expect(r.cursor).toBe('121');
    expect(r.isGranted()).toBe(false);
    expect(r.denialReason).toBe('NO_RESERVATION');
  });
});
