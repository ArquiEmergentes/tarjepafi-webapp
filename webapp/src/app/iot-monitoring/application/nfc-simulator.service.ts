import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, map } from 'rxjs';
import { POLL_INTERVALS, PollingService } from '../../shared/application/polling.service';
import { CardTapEvent } from '../domain/model/card-tap-event.entity';
import { ReadersApiEndpoint, TapEventsApiEndpoint } from '../infrastructure/iot-api-endpoints';

/** Lecturas que se muestran en el historial en vivo. */
const HISTORY_SIZE = 50;
/** Espera entre consultas de una lectura que quedó `PENDING` (la API sugiere ~1 s). */
const PENDING_POLL_MS = 1_000;
/** Máximo de consultas antes de dejarla como pendiente en pantalla. */
const PENDING_MAX_TRIES = 30;

const byCursorDesc = (a: CardTapEvent, b: CardTapEvent) => Number(b.cursor) - Number(a.cursor);

/**
 * Simulador del lector NFC (A5). Solo es interfaz: "Pasar tarjeta" llama a `POST /iot/readers/{id}/taps` y el
 * backend resuelve la lectura con sus reglas. El historial en vivo (simulador y Wokwi) se lee con polling de
 * `GET /iot/tap-events`.
 */
@Injectable({ providedIn: 'root' })
export class NfcSimulator {
  private readonly readersApi = inject(ReadersApiEndpoint);
  private readonly tapsApi = inject(TapEventsApiEndpoint);
  private readonly polling = inject(PollingService);

  private readonly events = signal<CardTapEvent[]>([]);
  readonly history = this.events.asReadonly();
  readonly historyLoaded = signal(false);
  readonly historyFailed = signal(false);

  /**
   * "Pasar tarjeta". Si la API responde `202` con la lectura `PENDING`, la consulta por id hasta que tenga
   * resultado. `onPending` se llama con la lectura pendiente para mostrar "Procesando…" mientras tanto.
   */
  async tap(readerId: string, cardUid: string, onPending?: (event: CardTapEvent) => void): Promise<CardTapEvent> {
    const response = await firstValueFrom(this.readersApi.tap(readerId, cardUid.trim()));
    let event = response.event;
    this.merge([event]);
    if (!response.pending) return event;

    onPending?.(event);
    for (let i = 0; i < PENDING_MAX_TRIES && event.isPending(); i++) {
      await new Promise((resolve) => setTimeout(resolve, PENDING_POLL_MS));
      event = await firstValueFrom(this.tapsApi.getById(event.id));
      this.merge([event]);
    }
    return event;
  }

  /** Historial en vivo mientras viva la pantalla: primera página y luego solo lo nuevo, cada 2 s. */
  watch(destroyRef: DestroyRef, onNew?: (events: CardTapEvent[]) => void): void {
    this.polling
      .cursor((after) => this.tapsApi.page(after, null, after ? 200 : HISTORY_SIZE), {
        intervalMs: POLL_INTERVALS.taps,
        destroyRef,
        onError: () => {
          if (!this.historyLoaded()) this.historyFailed.set(true);
        },
      })
      .subscribe((page) => {
        this.historyLoaded.set(true);
        this.historyFailed.set(false);
        if (page.items.length) {
          this.merge(page.items);
          onNew?.(page.items);
        }
        void this.refreshPending();
      });
  }

  /** Las últimas lecturas del campus (simulador y Wokwi), de la más nueva a la más antigua. */
  recent(limit: number): Observable<CardTapEvent[]> {
    return this.tapsApi.page(null, null, limit).pipe(map((page) => [...page.items].sort(byCursorDesc).slice(0, limit)));
  }

  /** Una lectura que llegó `PENDING` no vuelve con su resultado en el polling: se consulta por id. */
  private async refreshPending(): Promise<void> {
    const pending = this.events().filter((e) => e.isPending()).slice(0, 5);
    for (const p of pending) {
      try {
        this.merge([await firstValueFrom(this.tapsApi.getById(p.id))]);
      } catch {
        // se reintenta en la siguiente vuelta
      }
    }
  }

  private merge(incoming: CardTapEvent[]): void {
    this.events.update((list) => {
      const byId = new Map(list.map((e) => [e.id, e]));
      for (const e of incoming) byId.set(e.id, e);
      return [...byId.values()].sort(byCursorDesc).slice(0, HISTORY_SIZE);
    });
  }
}
