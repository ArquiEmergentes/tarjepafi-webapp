import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LocalDateTime, addMinutes, datePart, normalizeLocalDateTime } from '../domain/date-time';
import { ApiProblem, toApiProblem } from '../infrastructure/api-error';
import { CampusClockResource, SimulationClockApi } from '../infrastructure/simulation-clock-api';
import { PollingService } from './polling.service';

/** Hora con la que arranca el entorno demo del backend (`FRONTEND_HANDOFF.md` §5). */
export const DEMO_CLOCK_START: LocalDateTime = '2026-10-07T09:50:00';

/** Cada cuánto se vuelve a leer la hora del campus (puede avanzar en el servidor o moverla otro admin). */
const REFRESH_MS = 30_000;

/**
 * Reloj del campus. La hora la da el backend (`GET /simulation/clock`) y solo el administrador la mueve
 * (`PUT /simulation/clock`). Toda pantalla que dependa de "hoy" o "ahora" lee la hora desde aquí,
 * nunca la del navegador.
 */
@Injectable({ providedIn: 'root' })
export class SimulatedClock {
  private readonly api = inject(SimulationClockApi);
  private readonly polling = inject(PollingService);
  private readonly current = signal<CampusClockResource | null>(null);

  /** Hora del campus; '' hasta la primera lectura (ver `ready`). */
  readonly now = computed<LocalDateTime>(() => this.current()?.now ?? '');
  readonly today = computed(() => datePart(this.now()));
  readonly ready = computed(() => this.current() !== null);
  /** true si el backend corre el reloj simulado (se puede mover); false si sigue la hora real. */
  readonly simulated = computed(() => this.current()?.simulated ?? false);

  /** Lee la hora ahora mismo. */
  async refresh(): Promise<LocalDateTime | null> {
    try {
      this.apply(await firstValueFrom(this.api.get()));
      return this.now();
    } catch {
      return null;
    }
  }

  /** Mantiene la hora al día mientras viva la pantalla que llama (el layout autenticado). */
  watch(destroyRef: DestroyRef): void {
    this.polling.every(() => this.api.get(), { intervalMs: REFRESH_MS, destroyRef }).subscribe((c) => this.apply(c));
  }

  /** Mueve el reloj (solo ADMIN). Devuelve el error de la API, o null si se movió. */
  async moveTo(time: LocalDateTime): Promise<ApiProblem | null> {
    try {
      this.apply(await firstValueFrom(this.api.set(normalizeLocalDateTime(time))));
      return null;
    } catch (error) {
      return toApiProblem(error);
    }
  }

  advance(minutes: number): Promise<ApiProblem | null> {
    return this.moveTo(addMinutes(this.now(), minutes));
  }

  private apply(clock: CampusClockResource): void {
    this.current.set({ now: normalizeLocalDateTime(clock.now), simulated: clock.simulated });
  }
}
