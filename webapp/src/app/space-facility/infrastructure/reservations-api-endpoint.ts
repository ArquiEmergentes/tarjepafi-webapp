import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseApiEndpoint, apiUrl, toHttpParams } from '../../shared/infrastructure/base-api-endpoint';
import { LocalDateTime } from '../../shared/domain/date-time';
import { CampusPresences, Reservation, ReservationProps } from '../domain/model/reservation.entity';

export type ReservationResource = ReservationProps;

export class ReservationAssembler {
  toEntityFromResource(r: ReservationResource): Reservation {
    return new Reservation({ ...r, checkedInAt: r.checkedInAt ?? null });
  }
}

/** `/reservations` (solo ADMIN). */
@Injectable({ providedIn: 'root' })
export class ReservationsApiEndpoint extends BaseApiEndpoint<Reservation, ReservationResource> {
  constructor() {
    super(inject(HttpClient), 'reservations', new ReservationAssembler());
  }

  /** CONFIRMED o CHECKED_IN cuyo horario contiene la hora del campus, en todo el campus. */
  active(): Observable<Reservation[]> {
    return this.http.get<ReservationResource[]>(this.url('active')).pipe(map((list) => list.map(this.toEntity)));
  }

  /** Solo una reserva CONFIRMED; si no, `409 INVALID_RESERVATION_STATE`. */
  cancel(id: string): Observable<Reservation> {
    return this.action(id, 'cancel');
  }
}

/** `GET /card-holders/{id}/campus-presences?from=&to=` (solo ADMIN). */
@Injectable({ providedIn: 'root' })
export class CampusPresencesApi {
  private readonly http = inject(HttpClient);

  of(cardHolderId: string, from?: LocalDateTime | null, to?: LocalDateTime | null): Observable<CampusPresences> {
    return this.http
      .get<CampusPresences>(apiUrl(`/card-holders/${encodeURIComponent(cardHolderId)}/campus-presences`), {
        params: toHttpParams({ from, to }),
      })
      .pipe(map((r) => ({ items: r.items ?? [], totalMinutes: r.totalMinutes ?? 0 })));
  }
}
