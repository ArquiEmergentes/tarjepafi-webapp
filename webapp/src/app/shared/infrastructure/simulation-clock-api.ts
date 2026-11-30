import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { LocalDateTime } from '../domain/date-time';
import { apiUrl } from './base-api-endpoint';

/** `GET/PUT /simulation/clock`: `{ now, simulated }`. */
export interface CampusClockResource {
  now: LocalDateTime;
  simulated: boolean;
}

@Injectable({ providedIn: 'root' })
export class SimulationClockApi {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('/simulation/clock');

  get(): Observable<CampusClockResource> {
    return this.http.get<CampusClockResource>(this.url);
  }

  /** Solo ADMIN; `409` si el reloj sigue la hora real. */
  set(now: LocalDateTime): Observable<CampusClockResource> {
    return this.http.put<CampusClockResource>(this.url, { now });
  }
}
