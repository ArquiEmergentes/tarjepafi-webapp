import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { CursorPage } from '../../shared/infrastructure/cursor-page';
import { CardTapEvent } from '../domain/model/card-tap-event.entity';
import { Incident } from '../domain/model/incident.entity';
import { READER_ACTION_PATHS, Reader, ReaderAction } from '../domain/model/reader.entity';
import { ReaderConfiguration } from '../domain/model/reader-configuration';
import { TelemetrySample } from '../domain/model/telemetry-sample.entity';
import { CardTapEventAssembler, IncidentAssembler, ReaderAssembler, TelemetryAssembler } from './iot.assemblers';
import { CardTapEventResource, IncidentResource, ReaderDetailResource, ReaderResource, RegisterReaderBody } from './iot.resources';

/** `GET /iot/readers/{id}`: el lector con sus últimas 20 muestras, sus incidencias y sus últimas 20 lecturas. */
export interface ReaderDetail {
  reader: Reader;
  /** De la más reciente a la más antigua. */
  telemetry: TelemetrySample[];
  incidents: Incident[];
  /** De la más reciente a la más antigua. */
  recentTaps: CardTapEvent[];
}

/** Resultado de `POST /iot/readers/{id}/taps`: `200` resuelta, o `202` todavía `PENDING`. */
export interface TapResponse {
  event: CardTapEvent;
  pending: boolean;
}

/** `/iot/readers` (solo ADMIN). */
@Injectable({ providedIn: 'root' })
export class ReadersApiEndpoint extends BaseApiEndpoint<Reader, ReaderResource> {
  private readonly telemetryAssembler = new TelemetryAssembler();
  private readonly incidentAssembler = new IncidentAssembler();
  private readonly tapAssembler = new CardTapEventAssembler();

  constructor() {
    super(inject(HttpClient), 'iot/readers', new ReaderAssembler());
  }

  detail(id: string): Observable<ReaderDetail> {
    return this.http.get<ReaderDetailResource>(this.url(id)).pipe(
      map((r) => ({
        reader: this.toEntity(r.reader),
        telemetry: (r.telemetry ?? []).map((t) => this.telemetryAssembler.toEntityFromResource(t)),
        incidents: (r.incidents ?? []).map((i) => this.incidentAssembler.toEntityFromResource(i)),
        recentTaps: (r.recentTaps ?? []).map((t) => this.tapAssembler.toEntityFromResource(t)),
      })),
    );
  }

  /** Alta (`201`, estado REGISTERED). */
  register(body: RegisterReaderBody): Observable<Reader> {
    return this.post(body);
  }

  /** Configuración nueva; si no es válida, la API responde `READER_CONFIGURATION_INVALID` y no cambia nada. */
  configure(id: string, configuration: Partial<ReaderConfiguration>): Observable<Reader> {
    return this.put(id, configuration, 'configuration');
  }

  runAction(id: string, action: ReaderAction): Observable<Reader> {
    return this.action(id, READER_ACTION_PATHS[action]);
  }

  /** Pasa una tarjeta como lo haría el lector (simulador; plan B de la demo). */
  tap(id: string, cardUid: string): Observable<TapResponse> {
    return this.http
      .post<CardTapEventResource>(this.url(id, 'taps'), { cardUid }, { observe: 'response' })
      .pipe(
        map((res) => {
          const event = this.tapAssembler.toEntityFromResource(res.body as CardTapEventResource);
          return { event, pending: res.status === 202 || event.isPending() };
        }),
      );
  }
}

/** `/iot/tap-events` (solo ADMIN): lecturas de todos los lectores, del simulador y de Wokwi. */
@Injectable({ providedIn: 'root' })
export class TapEventsApiEndpoint extends BaseApiEndpoint<CardTapEvent, CardTapEventResource> {
  constructor() {
    super(inject(HttpClient), 'iot/tap-events', new CardTapEventAssembler());
  }

  /** Polling: `after` = último `nextCursor`; trae solo lo nuevo. */
  page(after: string | null, readerId?: string | null, limit?: number): Observable<CursorPage<CardTapEvent>> {
    return this.getPage({ after, readerId, limit });
  }
}

/** `/iot/incidents` (solo ADMIN). */
@Injectable({ providedIn: 'root' })
export class IncidentsApiEndpoint extends BaseApiEndpoint<Incident, IncidentResource> {
  constructor() {
    super(inject(HttpClient), 'iot/incidents', new IncidentAssembler());
  }

  search(filters: { readerId?: string | null; open?: boolean | null } = {}): Observable<Incident[]> {
    return this.getAll({ readerId: filters.readerId, open: filters.open });
  }

  resolve(id: string): Observable<Incident> {
    return this.action(id, 'resolve');
  }
}
