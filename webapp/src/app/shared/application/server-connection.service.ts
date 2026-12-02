import { Injectable, computed, signal } from '@angular/core';

/** Tras este tiempo sin respuesta se avisa "Conectando con el servidor…". */
export const SLOW_REQUEST_MS = 3_000;
/** Tiempo máximo de espera de una petición: el backend de Azure puede tardar ~1 min en arrancar en frío. */
export const REQUEST_TIMEOUT_MS = 90_000;

/**
 * Estado de la conexión con la API para el aviso global de arranque en frío. El interceptor HTTP
 * informa qué peticiones tardan y cuáles fallaron sin respuesta del servidor.
 */
@Injectable({ providedIn: 'root' })
export class ServerConnection {
  private readonly slowRequests = signal(0);
  private readonly failed = signal(false);

  /** Hay peticiones esperando más de `SLOW_REQUEST_MS`. */
  readonly connecting = computed(() => this.slowRequests() > 0 && !this.failed());
  /** La última petición no obtuvo respuesta (red caída o timeout). */
  readonly unreachable = this.failed.asReadonly();

  requestSlow(): void {
    this.slowRequests.update((n) => n + 1);
  }

  slowRequestDone(): void {
    this.slowRequests.update((n) => Math.max(0, n - 1));
  }

  /** Una petición recibió respuesta del servidor (aunque sea un error HTTP). */
  reachable(): void {
    this.failed.set(false);
  }

  /** Una petición terminó sin respuesta del servidor. */
  unreachableNow(): void {
    this.failed.set(true);
  }

  dismiss(): void {
    this.failed.set(false);
  }
}
