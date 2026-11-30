import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { CredentialsStore } from '../../credentials/application/credentials.store';
import { CredentialStatus } from '../../credentials/domain/model/credential.entity';
import { ReadersStore } from '../../iot-monitoring/application/readers.store';
import { Reader, ReaderStatus } from '../../iot-monitoring/domain/model/reader.entity';
import { SpaceCatalog } from '../../space-facility/application/space-catalog.service';
import { SpacesApiEndpoint, SpaceOccupancy } from '../../space-facility/infrastructure/spaces-api-endpoint';
import { LocalDateTime } from '../../shared/domain/date-time';
import { DataRecord } from '../domain/model/data-record.entity';
import { DataRecordAssembler } from '../infrastructure/data-record.assembler';
import { DashboardApi, DashboardResource } from '../infrastructure/dashboard-api';

export interface DashboardSnapshot {
  date: string;
  now: LocalDateTime;
  attendance: {
    /** % que calcula el backend; null si aún no hay marcas resueltas. */
    rate: number | null;
    byStatus: Record<string, number>;
    attended: number;
    absent: number;
    pending: number;
    total: number;
  };
  access: { granted: number; denied: number };
  readers: { byStatus: Record<ReaderStatus, number>; total: number; offline: Reader[]; withIncidents: number };
  credentials: { byStatus: Record<CredentialStatus, number>; total: number };
  /** Ocupación de la entrada del campus (personas que entraron hoy y no salieron). */
  occupancy: (SpaceOccupancy & { spaceName: string }) | null;
  readings: { today: number; byHour: { hour: string; count: number }[]; recent: DataRecord[] };
}

const records = new DataRecordAssembler();

/**
 * Dashboard (A1). Todo lo calcula el backend: `GET /dashboard?date=` (asistencia, accesos, lecturas por hora y
 * recientes), más los conteos por estado de `GET /iot/readers` y `GET /credentials` y la ocupación de la entrada
 * del campus (`GET /spaces/{id}/occupancy`).
 */
@Injectable({ providedIn: 'root' })
export class DashboardQuery {
  private readonly dashboardApi = inject(DashboardApi);
  private readonly readers = inject(ReadersStore);
  private readonly credentials = inject(CredentialsStore);
  private readonly spaces = inject(SpaceCatalog);
  private readonly spacesApi = inject(SpacesApiEndpoint);

  /** Una lectura completa del dashboard (para el polling cada 5 s). */
  snapshot(date?: string | null): Observable<DashboardSnapshot> {
    return forkJoin({
      day: this.dashboardApi.day(date),
      readers: from(this.readers.load()),
      credentials: from(this.credentials.load()),
      occupancy: this.entranceOccupancy(),
    }).pipe(
      map(({ day, occupancy }) => {
        if (this.readers.loadError() || this.credentials.loadError()) throw new Error('No se pudo cargar el dashboard');
        return this.toSnapshot(day, occupancy);
      }),
    );
  }

  private entranceOccupancy(): Observable<DashboardSnapshot['occupancy']> {
    const spaces$ = this.spaces.spaces().length ? of(this.spaces.spaces()) : this.spaces.load();
    return spaces$.pipe(
      switchMap((list) => {
        const entrance = list.find((s) => s.type === 'CAMPUS_ENTRANCE');
        if (!entrance) return of(null);
        return this.spacesApi.occupancy(entrance.id).pipe(map((o) => ({ ...o, spaceName: entrance.name })));
      }),
      // Sin ocupación el resto del dashboard sigue mostrándose.
      catchError(() => of(null)),
    );
  }

  private toSnapshot(day: DashboardResource, occupancy: DashboardSnapshot['occupancy']): DashboardSnapshot {
    const byStatus = day.attendance?.byStatus ?? {};
    const count = (s: string) => byStatus[s] ?? 0;
    const readerList = this.readers.readers();
    return {
      date: day.date,
      now: day.now,
      attendance: {
        rate: day.attendance?.rate ?? null,
        byStatus,
        attended: count('PRESENT') + count('LATE'),
        absent: count('ABSENT'),
        pending: count('PENDING'),
        total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      },
      access: day.access ?? { granted: 0, denied: 0 },
      readers: {
        byStatus: this.readers.countByStatus(),
        total: readerList.length,
        offline: readerList.filter((r) => r.status === 'OFFLINE'),
        withIncidents: day.readersWithIncidents ?? 0,
      },
      credentials: { byStatus: this.credentials.countByStatus(), total: this.credentials.total() },
      occupancy,
      readings: {
        today: day.readings?.today ?? 0,
        byHour: day.readings?.byHour ?? [],
        recent: (day.readings?.recent ?? []).map((r) => records.toEntityFromResource(r)),
      },
    };
  }
}
