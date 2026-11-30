import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { CredentialsStore } from '../../credentials/application/credentials.store';
import { CredentialStatus } from '../../credentials/domain/model/credential.entity';
import { ReadersStore } from '../../iot-monitoring/application/readers.store';
import { Reader, ReaderStatus } from '../../iot-monitoring/domain/model/reader.entity';
import { SpaceCatalog } from '../../space-facility/application/space-catalog.service';
import { SpacesApiEndpoint, SpaceOccupancy } from '../../space-facility/infrastructure/spaces-api-endpoint';
import { LocalDateTime } from '../../shared/domain/date-time';
import { NfcSimulator } from '../../iot-monitoring/application/nfc-simulator.service';
import { CardTapEvent } from '../../iot-monitoring/domain/model/card-tap-event.entity';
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
  /**
   * `recent` son las últimas lecturas de `GET /iot/tap-events`, las mismas del simulador: traen el resultado
   * del negocio (asistencia, acceso denegado…) y el mensaje del lector. Los `CARD_READING` de `/dashboard`
   * solo dicen si la tarjeta se pudo leer, por eso no se usan aquí.
   */
  readings: { today: number; byHour: { hour: string; count: number }[]; recent: CardTapEvent[] };
}

/** Lecturas que muestra "Actividad reciente". */
const RECENT_TAPS = 8;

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
  private readonly taps = inject(NfcSimulator);

  /** Una lectura completa del dashboard (para el polling cada 5 s). */
  snapshot(date?: string | null): Observable<DashboardSnapshot> {
    return forkJoin({
      day: this.dashboardApi.day(date),
      readers: from(this.readers.load()),
      credentials: from(this.credentials.load()),
      occupancy: this.entranceOccupancy(),
      // Sin lecturas recientes el resto del dashboard sigue mostrándose.
      recent: this.taps.recent(RECENT_TAPS).pipe(catchError(() => of([] as CardTapEvent[]))),
    }).pipe(
      map(({ day, occupancy, recent }) => {
        if (this.readers.loadError() || this.credentials.loadError()) throw new Error('No se pudo cargar el dashboard');
        return this.toSnapshot(day, occupancy, recent);
      }),
    );
  }

  /** Titular de una tarjeta por UID (con las credenciales que ya cargó el dashboard). */
  holderOf(cardUid: string): { fullName: string; code: string } | null {
    const uid = cardUid.toUpperCase();
    return this.credentials.rows().find((r) => r.credential.cardUid.toUpperCase() === uid)?.holder ?? null;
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

  private toSnapshot(day: DashboardResource, occupancy: DashboardSnapshot['occupancy'], recent: CardTapEvent[]): DashboardSnapshot {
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
        recent,
      },
    };
  }
}
