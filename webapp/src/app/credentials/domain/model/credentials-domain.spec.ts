import { CredentialAssembler, EnrollmentVerificationAssembler } from '../../infrastructure/credential.assemblers';
import { CredentialResource } from '../../infrastructure/credential.resource';

const resource = (over: Partial<CredentialResource> = {}): CredentialResource => ({
  id: 'cred-1',
  cardUid: '01:02:03:04',
  cardHolderId: 'ch-u202312966',
  status: 'ACTIVE',
  issuedAt: '2026-08-17T09:00:00',
  statusChangedAt: '2026-08-17T09:00:00',
  lastUsedAt: null,
  availableActions: ['BLOCK', 'REPORT_LOST', 'DEACTIVATE'],
  holder: {
    id: 'ch-u202312966', code: 'U202312966', fullName: 'Javier Gonzales', email: 'u202312966@upc.edu.pe',
    role: 'STUDENT', program: 'Ingeniería de Software', enrollmentStatus: 'COMPLETED',
  },
  ...over,
});

const assembler = new CredentialAssembler();

describe('Credential (desde la API)', () => {
  it('habilita las acciones que devuelve el backend en availableActions', () => {
    const card = assembler.toEntityFromResource(resource());
    expect(card.can('BLOCK')).toBe(true);
    expect(card.can('REACTIVATE')).toBe(false);
    expect(card.availableActions()).toEqual(['BLOCK', 'REPORT_LOST', 'DEACTIVATE']);
  });

  it('una tarjeta sin acciones disponibles no habilita ningún botón', () => {
    const card = assembler.toEntityFromResource(resource({ status: 'DEACTIVATED', availableActions: null }));
    expect(card.availableActions()).toEqual([]);
  });

  it('trae su titular embebido, o null si está en stock', () => {
    const linked = assembler.toEntityFromResource(resource());
    expect(linked.holder?.code).toBe('U202312966');
    expect(linked.holder?.isStudent()).toBe(true);

    const stock = assembler.toEntityFromResource(resource({ cardHolderId: null, holder: null }));
    expect(stock.isLinked()).toBe(false);
    expect(stock.holder).toBeNull();
  });

  it('acepta estados nuevos de la API sin romperse', () => {
    const card = assembler.toEntityFromResource(resource({ status: 'SUSPENDED_BY_BANK', availableActions: [] }));
    expect(card.status).toBe('SUSPENDED_BY_BANK');
    expect(card.isActive()).toBe(false);
  });
});

describe('Verificación de matrículas (desde la API)', () => {
  it('convierte las tarjetas desactivadas del resumen', () => {
    const result = new EnrollmentVerificationAssembler().toEntityFromResource({
      executedAt: '2026-10-07T09:50:00',
      deadline: '2026-10-03T23:59:59',
      deadlinePassed: true,
      deactivated: [resource({ status: 'DEACTIVATED', availableActions: ['REACTIVATE'] })],
      unchangedCount: 12,
      failedCount: 0,
    });
    expect(result.deadlinePassed).toBe(true);
    expect(result.deactivated[0].status).toBe('DEACTIVATED');
    expect(result.deactivated[0].can('REACTIVATE')).toBe(true);
    expect(result.unchangedCount).toBe(12);
  });
});
