import { DestroyRef, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, catchError, exhaustMap, tap, timer } from 'rxjs';
import { CursorPage } from '../infrastructure/cursor-page';

/** Intervalos acordados con el backend (`FRONTEND_HANDOFF.md` §4). */
export const POLL_INTERVALS = {
  /** Lecturas NFC y registros de acceso. */
  taps: 2_000,
  /** Asistencia de una clase en vivo. */
  liveSession: 2_000,
  /** Estado de los lectores. */
  readers: 5_000,
  /** Dashboard del día. */
  dashboard: 5_000,
} as const;

export interface CursorPollingOptions {
  /** Cada cuántos ms se consulta. */
  intervalMs: number;
  /** Cursor desde el que empezar; sin él, la primera consulta trae la primera página. */
  after?: string | null;
  /** Ciclo de vida de la pantalla: al destruirse, el polling se detiene. */
  destroyRef: DestroyRef;
  /** Se llama cuando una consulta falla; el polling sigue en la siguiente vuelta. */
  onError?: (error: unknown) => void;
}

export interface IntervalPollingOptions {
  intervalMs: number;
  destroyRef: DestroyRef;
  onError?: (error: unknown) => void;
  /** Si es false, la primera consulta espera un intervalo (cuando la pantalla ya cargó los datos). */
  immediate?: boolean;
}

/**
 * Polling de la API (no hay push: es el contrato del backend). Nunca solapa consultas: si una tarda más que
 * el intervalo, la siguiente espera. Se detiene al destruirse la pantalla.
 */
@Injectable({ providedIn: 'root' })
export class PollingService {
  /**
   * Polling de una lista por cursor. Cada vuelta pide `fetch(after)` con el último `nextCursor` y emite la
   * página recibida (la primera vez, la lista inicial; luego solo lo nuevo, que puede venir vacío).
   */
  cursor<T>(fetch: (after: string | null) => Observable<CursorPage<T>>, options: CursorPollingOptions): Observable<CursorPage<T>> {
    let after = options.after ?? null;
    return timer(0, options.intervalMs).pipe(
      exhaustMap(() =>
        fetch(after).pipe(
          tap((page) => {
            if (page.nextCursor) after = page.nextCursor;
          }),
          catchError((error: unknown) => {
            options.onError?.(error);
            return EMPTY;
          }),
        ),
      ),
      takeUntilDestroyed(options.destroyRef),
    );
  }

  /** Polling simple: vuelve a pedir el mismo recurso cada `intervalMs` (lectores, dashboard). */
  every<T>(fetch: () => Observable<T>, options: IntervalPollingOptions): Observable<T> {
    return timer(options.immediate === false ? options.intervalMs : 0, options.intervalMs).pipe(
      exhaustMap(() =>
        fetch().pipe(
          catchError((error: unknown) => {
            options.onError?.(error);
            return EMPTY;
          }),
        ),
      ),
      takeUntilDestroyed(options.destroyRef),
    );
  }
}
