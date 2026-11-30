import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiUrl, toHttpParams } from '../../shared/infrastructure/base-api-endpoint';
import { DataRecordResource } from './data-record.resource';

/** `GET /dashboard?date=` (solo ADMIN): el día calculado por Data Management con los hechos registrados. */
export interface DashboardResource {
  date: string;
  now: string;
  attendance: { byStatus: Record<string, number>; rate: number | null };
  access: { granted: number; denied: number };
  readings: { today: number; byHour: { hour: string; count: number }[]; recent: DataRecordResource[] };
  readersWithIncidents: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);

  /** Sin `date`, hoy según el reloj del campus. */
  day(date?: string | null): Observable<DashboardResource> {
    return this.http.get<DashboardResource>(apiUrl('/dashboard'), { params: toHttpParams({ date }) });
  }
}
