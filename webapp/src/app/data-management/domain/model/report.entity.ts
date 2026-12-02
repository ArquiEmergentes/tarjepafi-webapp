import { LocalDateTime } from '../../../shared/domain/date-time';

export type ReportType = 'WEEKLY' | 'MONTHLY' | 'SEMESTER';
/** Estados conocidos; la API puede agregar otros. */
export type ReportStatus = 'GENERATING' | 'GENERATED' | 'ERROR';

export const REPORT_TYPES: readonly ReportType[] = ['WEEKLY', 'MONTHLY', 'SEMESTER'];

/** Ruta de generación: `POST /reports/{weekly|monthly|semester}`. */
export const REPORT_TYPE_PATHS: Record<ReportType, string> = { WEEKLY: 'weekly', MONTHLY: 'monthly', SEMESTER: 'semester' };

/** Resumen que calcula el backend con los hechos registrados (null mientras se genera). */
export interface ReportSummary {
  /** % de estudiantes presentes o tarde sobre las marcas resueltas. */
  attendanceRate: number;
  accessGranted: number;
  accessDenied: number;
  /** "HH:00" con más lecturas, o null sin lecturas. */
  peakHour: string | null;
  readersWithIncidents: number;
}

/** Un día del periodo con al menos un hecho (`days` de `GET /reports/{id}`). */
export interface ReportDay {
  date: string;
  readings: number;
  /** null si ese día no se resolvió ninguna asistencia. */
  attendanceRate: number | null;
  accessGranted: number;
  accessDenied: number;
}

export interface ReportProps {
  id: string;
  reportType: ReportType;
  periodStart: LocalDateTime;
  periodEnd: LocalDateTime;
  status: ReportStatus | string;
  generatedAt: LocalDateTime | null;
  totalRecords: number;
  summary: ReportSummary | null;
  requestedBy: string;
}

/** Reporte semanal, mensual o semestral. Lo genera el backend (pasa por GENERATING y queda GENERATED o ERROR). */
export class Report {
  readonly id: string;
  readonly reportType: ReportType;
  readonly periodStart: LocalDateTime;
  readonly periodEnd: LocalDateTime;
  readonly status: ReportStatus | string;
  readonly generatedAt: LocalDateTime | null;
  readonly totalRecords: number;
  readonly summary: ReportSummary | null;
  readonly requestedBy: string;

  constructor(props: ReportProps) {
    this.id = props.id;
    this.reportType = props.reportType;
    this.periodStart = props.periodStart;
    this.periodEnd = props.periodEnd;
    this.status = props.status;
    this.generatedAt = props.generatedAt;
    this.totalRecords = props.totalRecords;
    this.summary = props.summary;
    this.requestedBy = props.requestedBy;
  }

  isGenerating(): boolean {
    return this.status === 'GENERATING';
  }

  isGenerated(): boolean {
    return this.status === 'GENERATED';
  }

  hasData(): boolean {
    return this.isGenerated() && this.totalRecords > 0;
  }
}
