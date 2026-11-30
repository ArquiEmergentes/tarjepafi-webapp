import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { Report, ReportType } from '../domain/model/report.entity';
import { ReportDetail, ReportsApiEndpoint } from '../infrastructure/reports-api-endpoint';

/** Espera entre consultas mientras el reporte está GENERATING (la API sugiere cada segundo, ~2 s en total). */
const POLL_MS = 1_000;
/** Máximo de consultas antes de dejar de esperar (el reporte sigue en la lista). */
const MAX_POLLS = 60;

export type ReportResult<T> = { ok: true; value: T } | { ok: false; problem: ApiProblem };

/**
 * Reportes (A7). El backend valida el periodo, calcula el resumen y los días; aquí se pide la generación
 * (`202`) y se consulta `GET /reports/{id}` hasta que quede GENERATED.
 */
@Injectable({ providedIn: 'root' })
export class ReportsStore {
  private readonly api = inject(ReportsApiEndpoint);

  private readonly list = signal<Report[]>([]);
  readonly reports = this.list.asReadonly();
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly loaded = signal(false);

  /** `GET /reports`: los GENERATING primero y luego los más recientes (orden de la API). */
  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.list.set(await firstValueFrom(this.api.getAll()));
      this.loaded.set(true);
      for (const r of this.list().filter((x) => x.isGenerating())) void this.follow(r.id);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Pide el reporte; sin fechas, el backend elige el periodo que contiene hoy. */
  async generate(type: ReportType, start?: string, end?: string): Promise<ReportResult<Report>> {
    try {
      const period = start && end ? { periodStart: start, periodEnd: end } : undefined;
      const created = await firstValueFrom(this.api.generate(type, period));
      this.list.update((list) => [created, ...list.filter((r) => r.id !== created.id)]);
      void this.follow(created.id);
      return { ok: true, value: created };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  detail(id: string): Promise<ReportDetail> {
    return firstValueFrom(this.api.detail(id));
  }

  /** Consulta el reporte cada segundo hasta que deje de estar GENERATING. */
  private async follow(id: string): Promise<void> {
    for (let i = 0; i < MAX_POLLS; i++) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      try {
        // `GET /reports/{id}` responde `{ report, days }`.
        const { report } = await firstValueFrom(this.api.detail(id));
        this.list.update((list) => list.map((r) => (r.id === id ? report : r)));
        if (!report.isGenerating()) return;
      } catch {
        // se reintenta en la siguiente vuelta
      }
    }
  }
}
