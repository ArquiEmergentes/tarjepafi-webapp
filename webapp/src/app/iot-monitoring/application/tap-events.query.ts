import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LocalDateTime, isAfter, isBefore } from '../../shared/domain/date-time';
import { CardTapEvent } from '../domain/model/card-tap-event.entity';
import { TapEventsApiEndpoint } from '../infrastructure/iot-api-endpoints';

/**
 * @deprecated Consulta del dashboard calculado en el cliente. Se elimina en la fase 5, cuando el dashboard
 * pase a `GET /dashboard?date=`.
 */
@Injectable({ providedIn: 'root' })
export class TapEventsQuery {
  private readonly api = inject(TapEventsApiEndpoint);

  async between(start: LocalDateTime, end: LocalDateTime): Promise<CardTapEvent[]> {
    const page = await firstValueFrom(this.api.page(null, null, 200));
    return page.items.filter((e) => !isBefore(e.tappedAt, start) && !isAfter(e.tappedAt, end));
  }
}
