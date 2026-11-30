import { badgeStyle, humanizeStatus, isKnownStatus } from './status-badge';

describe('StatusBadge (enums tolerantes)', () => {
  it('conoce los estados nuevos de la API', () => {
    expect(isKnownStatus('attendance', 'JUSTIFIED')).toBe(true);
    expect(isKnownStatus('space', 'OCCUPIED')).toBe(true);
    expect(isKnownStatus('reservation', 'FORFEITED')).toBe(true);
  });

  it('un valor desconocido se muestra en tono neutro, con su propio texto', () => {
    expect(isKnownStatus('reader', 'REBOOTING')).toBe(false);
    expect(badgeStyle('reader', 'REBOOTING').tone).toBe('neutral');
    expect(humanizeStatus('RESERVATION_REQUIRED')).toBe('Reservation required');
  });
});
