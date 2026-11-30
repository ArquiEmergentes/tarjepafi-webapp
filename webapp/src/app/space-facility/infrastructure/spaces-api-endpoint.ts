import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseApiEndpoint, toHttpParams } from '../../shared/infrastructure/base-api-endpoint';
import { LocalDateTime } from '../../shared/domain/date-time';
import { Reservation } from '../domain/model/reservation.entity';
import { AccessPolicy, HolderRole, Space } from '../domain/model/space.entity';
import { ReservationAssembler, ReservationResource } from './reservations-api-endpoint';
import { SpaceAssembler } from './space.assembler';
import { CreateSpaceBody, SpaceResource } from './space.resource';

/** `GET /spaces/{id}/occupancy`: solo la entrada y la salida del campus se cuentan (`tracked: true`). */
export interface SpaceOccupancy {
  capacity: number;
  currentOccupancy: number;
  isFull: boolean;
  tracked: boolean;
}

/** `/spaces`: lectura para cualquier usuario con sesión; altas, cambios, ocupación y reservas solo ADMIN. */
@Injectable({ providedIn: 'root' })
export class SpacesApiEndpoint extends BaseApiEndpoint<Space, SpaceResource> {
  private readonly reservations = new ReservationAssembler();

  constructor() {
    super(inject(HttpClient), 'spaces', new SpaceAssembler());
  }

  /** Registrar un espacio (TS18): `201`, queda AVAILABLE. */
  create(body: CreateSpaceBody): Observable<Space> {
    return this.post(body);
  }

  /** Mantenimiento (`MAINTENANCE`) o disponible (`AVAILABLE`). */
  setStatus(id: string, status: 'AVAILABLE' | 'MAINTENANCE'): Observable<Space> {
    return this.patch(id, { status }, 'status');
  }

  /** Política de acceso y roles admitidos (TS28). */
  setAccessPolicy(id: string, accessPolicy: AccessPolicy, allowedRoles: HolderRole[]): Observable<Space> {
    return this.patch(id, { accessPolicy, allowedRoles }, 'access-policy');
  }

  occupancy(id: string): Observable<SpaceOccupancy> {
    return this.http.get<SpaceOccupancy>(this.url(id, 'occupancy'));
  }

  /** Reservas cuyo horario toca el rango (ambos límites opcionales), de la más antigua a la más reciente. */
  reservationsOf(id: string, from?: LocalDateTime | null, to?: LocalDateTime | null): Observable<Reservation[]> {
    return this.http
      .get<ReservationResource[]>(this.url(id, 'reservations'), { params: toHttpParams({ from, to }) })
      .pipe(map((list) => list.map((r) => this.reservations.toEntityFromResource(r))));
  }

  /** El administrador reserva para un titular (`201` CONFIRMED). */
  reserve(id: string, body: { cardHolderId: string; startTime: LocalDateTime; endTime: LocalDateTime }): Observable<Reservation> {
    return this.http
      .post<ReservationResource>(this.url(id, 'reservations'), body)
      .pipe(map((r) => this.reservations.toEntityFromResource(r)));
  }
}
