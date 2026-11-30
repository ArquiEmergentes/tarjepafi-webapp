import { ReportAssembler } from '../../infrastructure/reports-api-endpoint';
import { reportToCsv } from '../../presentation/report-csv';
import { ReportDay } from './report.entity';

const generated = new ReportAssembler().toEntityFromResource({
  id: 'rep-003', reportType: 'MONTHLY', periodStart: '2026-10-01T00:00:00', periodEnd: '2026-10-31T23:59:59', status: 'GENERATED',
  generatedAt: '2026-10-07T08:00:00', totalRecords: 439, requestedBy: 'usr-001',
  summary: { attendanceRate: 80.9, accessGranted: 88, accessDenied: 14, peakHour: '07:00', readersWithIncidents: 5 },
});

const days: ReportDay[] = [
  { date: '2026-10-05', readings: 120, attendanceRate: 82.5, accessGranted: 40, accessDenied: 6 },
  { date: '2026-10-06', readings: 98, attendanceRate: null, accessGranted: 48, accessDenied: 8 },
];

describe('Report (desde la API)', () => {
  it('un reporte GENERATED con registros tiene datos', () => {
    expect(generated.isGenerated()).toBe(true);
    expect(generated.hasData()).toBe(true);
  });

  it('mientras se genera no tiene resumen ni datos', () => {
    const generating = new ReportAssembler().toEntityFromResource({
      id: 'rep-9', reportType: 'WEEKLY', periodStart: '2026-10-05T00:00:00', periodEnd: '2026-10-11T23:59:59', status: 'GENERATING',
      generatedAt: null, totalRecords: undefined as never, summary: null, requestedBy: 'usr-1',
    });
    expect(generating.isGenerating()).toBe(true);
    expect(generating.hasData()).toBe(false);
    expect(generating.totalRecords).toBe(0);
  });
});

describe('reportToCsv', () => {
  const csv = reportToCsv(generated, days);
  const lines = csv.replace('﻿', '').split('\r\n');

  it('incluye los datos del reporte y una fila por día que devolvió la API', () => {
    expect(lines[0]).toBe('reporte,rep-003');
    expect(lines).toContain('2026-10-05,120,82.5,40,6,,');
    expect(lines).toContain('2026-10-06,98,,48,8,,');
  });

  it('cierra con la fila TOTAL tomada del resumen del backend', () => {
    expect(lines.at(-1)).toBe('TOTAL,218,80.9,88,14,07:00,5');
  });
});
