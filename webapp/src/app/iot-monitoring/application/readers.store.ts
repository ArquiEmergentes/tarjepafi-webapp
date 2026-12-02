import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { Incident } from '../domain/model/incident.entity';
import { DeviceType, READER_STATUSES, Reader, ReaderAction, ReaderStatus } from '../domain/model/reader.entity';
import { ReaderConfiguration } from '../domain/model/reader-configuration';
import { IncidentsApiEndpoint, ReaderDetail, ReadersApiEndpoint } from '../infrastructure/iot-api-endpoints';

export type ReaderResult<T> = { ok: true; value: T } | { ok: false; problem: ApiProblem };

export interface RegisterReaderInput {
  id: string;
  name: string;
  deviceType: DeviceType | null;
  spaceId: string | null;
  configuration: Partial<ReaderConfiguration>;
}

/**
 * Lectores e incidencias (A4). Los estados (incluido OFFLINE por falta de heartbeats), las validaciones de
 * registro y configuración y las incidencias los decide el backend: aquí solo se leen y se envían acciones.
 */
@Injectable({ providedIn: 'root' })
export class ReadersStore {
  private readonly readersApi = inject(ReadersApiEndpoint);
  private readonly incidentsApi = inject(IncidentsApiEndpoint);

  private readonly readerList = signal<Reader[]>([]);
  private readonly incidentList = signal<Incident[]>([]);

  readonly readers = this.readerList.asReadonly();
  readonly incidents = this.incidentList.asReadonly();
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly loaded = signal(false);

  readonly countByStatus = computed(() => {
    const counts = Object.fromEntries(READER_STATUSES.map((s) => [s, 0])) as Record<ReaderStatus, number>;
    for (const r of this.readerList()) {
      if (r.status in counts) counts[r.status as ReaderStatus]++;
    }
    return counts;
  });
  readonly openIncidents = computed(() => this.incidentList().filter((i) => i.isOpen()));

  /** `GET /iot/readers` y `GET /iot/incidents`. */
  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.apply(await firstValueFrom(forkJoin({ readers: this.readersApi.getAll(), incidents: this.incidentsApi.search() })));
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Para el polling de la lista (cada 5 s): mismo contenido que `load` sin tocar los indicadores de carga. */
  snapshot() {
    return forkJoin({ readers: this.readersApi.getAll(), incidents: this.incidentsApi.search() });
  }

  apply(data: { readers: Reader[]; incidents: Incident[] }): void {
    this.readerList.set([...data.readers].sort((a, b) => a.id.localeCompare(b.id)));
    this.incidentList.set(data.incidents);
    this.loaded.set(true);
  }

  async ensureLoaded(): Promise<void> {
    if (!this.loaded() && !this.loading()) await this.load();
  }

  reader(id: string): Reader | undefined {
    return this.readerList().find((r) => r.id === id);
  }

  /** `GET /iot/readers/{id}`: lector, telemetría, incidencias y últimas lecturas. */
  detail(id: string) {
    return this.readersApi.detail(id);
  }

  async register(input: RegisterReaderInput): Promise<ReaderResult<Reader>> {
    return this.command(
      this.readersApi.register({
        id: input.id.trim(),
        name: input.name.trim(),
        deviceType: input.deviceType,
        spaceId: input.spaceId,
        configuration: input.configuration,
      }),
    );
  }

  /** Activar, desactivar e iniciar/finalizar mantenimiento (según `availableActions`). */
  changeStatus(readerId: string, action: ReaderAction): Promise<ReaderResult<Reader>> {
    return this.command(this.readersApi.runAction(readerId, action));
  }

  /** `PUT /iot/readers/{id}/configuration`: si no es válida, la API la rechaza y se conserva la anterior. */
  updateConfiguration(readerId: string, config: Partial<ReaderConfiguration>): Promise<ReaderResult<Reader>> {
    return this.command(this.readersApi.configure(readerId, config));
  }

  /** "Marcar como resuelta". */
  async resolveIncident(incidentId: string): Promise<ReaderResult<Incident>> {
    try {
      const resolved = await firstValueFrom(this.incidentsApi.resolve(incidentId));
      this.incidentList.update((list) => list.map((i) => (i.id === resolved.id ? resolved : i)));
      return { ok: true, value: resolved };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  /** Refleja un detalle recién leído en la lista. */
  applyDetail(detail: ReaderDetail): void {
    this.upsert(detail.reader);
  }

  private async command(call: ReturnType<ReadersApiEndpoint['runAction']>): Promise<ReaderResult<Reader>> {
    try {
      const reader = await firstValueFrom(call);
      this.upsert(reader);
      return { ok: true, value: reader };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  private upsert(reader: Reader): void {
    this.readerList.update((list) => {
      const exists = list.some((r) => r.id === reader.id);
      const next = exists ? list.map((r) => (r.id === reader.id ? reader : r)) : [...list, reader];
      return next.sort((a, b) => a.id.localeCompare(b.id));
    });
  }
}
