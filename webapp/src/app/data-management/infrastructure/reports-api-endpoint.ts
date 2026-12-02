import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { REPORT_TYPE_PATHS, Report, ReportDay, ReportProps, ReportType } from '../domain/model/report.entity';

export type ReportResource = ReportProps;

/** `GET /reports/{id}`: el reporte y sus días (vacío hasta que esté GENERATED). */
export interface ReportDetail {
  report: Report;
  days: ReportDay[];
}

export class ReportAssembler {
  toEntityFromResource(r: ReportResource): Report {
    return new Report({ ...r, generatedAt: r.generatedAt ?? null, summary: r.summary ?? null, totalRecords: r.totalRecords ?? 0 });
  }
}

/** `/reports` (solo ADMIN). */
@Injectable({ providedIn: 'root' })
export class ReportsApiEndpoint extends BaseApiEndpoint<Report, ReportResource> {
  constructor() {
    super(inject(HttpClient), 'reports', new ReportAssembler());
  }

  /**
   * `POST /reports/{tipo}` (`202`, GENERATING). Sin periodo, el backend usa la semana, el mes o el ciclo que
   * contiene hoy según el reloj del campus. Fechas `yyyy-MM-dd`, fin incluido.
   */
  generate(type: ReportType, period?: { periodStart: string; periodEnd: string }): Observable<Report> {
    return this.http.post<ReportResource>(this.url(REPORT_TYPE_PATHS[type]), period ?? {}).pipe(map(this.toEntity));
  }

  /** `GET /reports/{id}`. Ojo: responde `{ report, days }`, no el reporte suelto (no usar `getById`). */
  detail(id: string): Observable<ReportDetail> {
    return this.http
      .get<{ report: ReportResource; days: ReportDay[] }>(this.url(id))
      .pipe(map((r) => ({ report: this.toEntity(r.report), days: r.days ?? [] })));
  }
}
