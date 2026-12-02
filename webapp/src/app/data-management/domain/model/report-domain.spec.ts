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
  /** Devuelve la clave: así el test no depende de los textos. */
  const t = (key: string) => key;
  const linesOf = (language: 'es' | 'en') => reportToCsv(generated, days, { language, t }).replace('﻿', '').split('\r\n');

  it('en español usa ";", coma decimal y fechas dd/MM/yyyy (Excel en español)', () => {
    const lines = linesOf('es');
    expect(lines[0]).toBe('reports.csv.title;reports.types.MONTHLY');
    expect(lines[1]).toBe('reports.columns.period;01/10/2026 - 31/10/2026');
    expect(lines).toContain('05/10/2026;120;82,5;40;6');
    expect(lines).toContain('06/10/2026;98;;48;8');
    expect(lines).toContain('reports.csv.total;218;80,9;88;14');
  });

  it('en inglés usa "," y punto decimal', () => {
    const lines = linesOf('en');
    expect(lines).toContain('2026-10-05,120,82.5,40,6');
    expect(lines).toContain('reports.csv.total,218,80.9,88,14');
  });

  it('incluye la hora pico y los lectores con incidencias del resumen del backend', () => {
    const lines = linesOf('es');
    expect(lines).toContain('reports.kpis.peakHour;07:00');
    expect(lines).toContain('reports.kpis.incidents;5');
  });
});
