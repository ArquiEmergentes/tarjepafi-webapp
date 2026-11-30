import { HttpErrorResponse } from '@angular/common/http';
import { toApiProblem } from '../../../shared/infrastructure/api-error';
import { CardTapEventAssembler, ReaderAssembler } from '../../infrastructure/iot.assemblers';
import { CardTapEventResource, ReaderResource } from '../../infrastructure/iot.resources';
import { readerFieldErrors } from '../../presentation/reader-errors';

const readerResource = (over: Partial<ReaderResource> = {}): ReaderResource => ({
  id: 'RDR-A-301', name: 'Lector Aula A-301', deviceType: 'CLASSROOM_READER', spaceId: 'sp-a301', status: 'ACTIVE',
  configuration: { readerMode: 'ATTENDANCE', communicationInterval: 30, heartbeatInterval: 60, firmwareVersion: '2.4.1' },
  registeredAt: '2026-08-10T09:00:00', lastSeenAt: '2026-10-07T09:49:30', availableActions: ['DEACTIVATE', 'START_MAINTENANCE'],
  ...over,
});

const tapResource = (over: Partial<CardTapEventResource> = {}): CardTapEventResource => ({
  id: 'evt-1', cursor: 246, readerId: 'RDR-A-301', cardUid: '01:02:03:04', tappedAt: '2026-10-07T10:00:05',
  outcome: 'ATTENDANCE', tone: 'success', messageKey: 'tap.attendanceTaken', messageParams: { course: 'Aplicaciones Web' },
  displayMessage: 'Asistencia tomada · Aplicaciones Web', source: 'READER', buffered: false, ...over,
});

describe('Reader (desde la API)', () => {
  const readers = new ReaderAssembler();

  it('habilita solo las acciones que devuelve el backend', () => {
    const r = readers.toEntityFromResource(readerResource());
    expect(r.can('DEACTIVATE')).toBe(true);
    expect(r.can('ACTIVATE')).toBe(false);
    expect(readers.toEntityFromResource(readerResource({ availableActions: null })).availableActions()).toEqual([]);
  });

  it('indica si está en servicio para el LED y los avisos', () => {
    expect(readers.toEntityFromResource(readerResource({ status: 'DEGRADED' })).isInService()).toBe(true);
    expect(readers.toEntityFromResource(readerResource({ status: 'OFFLINE' })).isInService()).toBe(false);
  });
});

describe('CardTapEvent (desde la API)', () => {
  const taps = new CardTapEventAssembler();

  it('normaliza el cursor y los campos opcionales', () => {
    const e = taps.toEntityFromResource(tapResource({ messageParams: undefined as never, buffered: undefined }));
    expect(e.cursor).toBe('246');
    expect(e.messageParams).toBeNull();
    expect(e.buffered).toBe(false);
  });

  it('pinta la pantalla con el tone del backend, o según el resultado si no viene', () => {
    expect(taps.toEntityFromResource(tapResource()).displayTone()).toBe('success');
    expect(taps.toEntityFromResource(tapResource({ outcome: 'REJECTED', tone: null })).displayTone()).toBe('error');
    expect(taps.toEntityFromResource(tapResource({ outcome: 'ACCESS', tone: null })).displayTone()).toBe('success');
  });

  it('una lectura PENDING se muestra como pendiente', () => {
    const e = taps.toEntityFromResource(tapResource({ outcome: 'PENDING', tone: null }));
    expect(e.isPending()).toBe(true);
    expect(e.displayTone()).toBe('pending');
  });

  it('conserva la marca de lectura guardada sin conexión (Wokwi)', () => {
    expect(taps.toEntityFromResource(tapResource({ buffered: true })).buffered).toBe(true);
  });
});

describe('readerFieldErrors', () => {
  const problem = (status: number, body: unknown) => toApiProblem(new HttpErrorResponse({ status, error: body }));

  it('pinta en sus campos los errors[] de READER_CONFIGURATION_INVALID', () => {
    expect(readerFieldErrors(problem(400, { code: 'READER_CONFIGURATION_INVALID', errors: ['FIRMWARE_FORMAT', 'HEARTBEAT_LOWER_THAN_COMMUNICATION'] })))
      .toEqual(['FIRMWARE_FORMAT', 'HEARTBEAT_LOWER_THAN_COMMUNICATION']);
  });

  it('traduce el ID inválido o repetido al campo ID', () => {
    expect(readerFieldErrors(problem(400, { code: 'READER_ID_INVALID' }))).toEqual(['ID_FORMAT']);
    expect(readerFieldErrors(problem(409, { code: 'READER_ID_TAKEN' }))).toEqual(['ID_TAKEN']);
  });

  it('traduce los fields de VALIDATION_FAILED, también los anidados en configuration', () => {
    expect(readerFieldErrors(problem(400, {
      code: 'VALIDATION_FAILED',
      fields: [{ field: 'name', message: 'must not be blank' }, { field: 'configuration.readerMode', message: 'must not be null' }],
    }))).toEqual(['NAME_REQUIRED', 'MODE_REQUIRED']);
  });

  it('otros errores van al mensaje general', () => {
    expect(readerFieldErrors(problem(404, { code: 'SPACE_NOT_FOUND' }))).toEqual([]);
  });
});
