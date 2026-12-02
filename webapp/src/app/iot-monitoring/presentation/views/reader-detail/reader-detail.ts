import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SpaceCatalog } from '../../../../space-facility/application/space-catalog.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { POLL_INTERVALS, PollingService } from '../../../../shared/application/polling.service';
import { SimulatedClock } from '../../../../shared/application/simulated-clock.service';
import { LocalDateTime, elapsedSince, formatDuration, timePart, toDisplayDate } from '../../../../shared/domain/date-time';
import { errorMessageKey, toApiProblem } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { LineChart, LinePoint } from '../../../../shared/presentation/components/line-chart/line-chart';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { ReadersStore } from '../../../application/readers.store';
import { Incident } from '../../../domain/model/incident.entity';
import { ReaderAction } from '../../../domain/model/reader.entity';
import { ReaderConfiguration } from '../../../domain/model/reader-configuration';
import { WEAK_SIGNAL_DBM } from '../../../domain/model/telemetry-sample.entity';
import { ReaderDetail } from '../../../infrastructure/iot-api-endpoints';
import {
  ReaderConfigurationDraft,
  ReaderConfigurationFields,
  fromDraft,
  toDraft,
} from '../../components/reader-configuration-fields/reader-configuration-fields';
import { ReaderActions } from '../../reader-actions.service';
import { ReaderFieldError, readerFieldErrors } from '../../reader-errors';

/** Heartbeats sin respuesta tras los que el backend marca el lector OFFLINE (`docs/API.md`). */
const MISSED_HEARTBEATS_FOR_OFFLINE = 3;

/**
 * A4 · Detalle de lector (`GET /iot/readers/{id}`, polling cada 5 s): resumen, configuración editable,
 * telemetría, incidencias y últimas lecturas.
 */
@Component({
  selector: 'tp-reader-detail',
  imports: [
    DatePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTabsModule, TranslatePipe,
    EmptyState, LineChart, PageHeader, Skeleton, StatusBadge, ReaderConfigurationFields,
  ],
  templateUrl: './reader-detail.html',
  styleUrl: './reader-detail.scss',
})
export class ReaderDetailPage {
  /** Parámetro de ruta `:readerId`. */
  readonly readerId = input.required<string>();

  private readonly store = inject(ReadersStore);
  private readonly catalog = inject(SpaceCatalog);
  private readonly actions = inject(ReaderActions);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly clock = inject(SimulatedClock);
  private readonly polling = inject(PollingService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly lang = inject(LanguageService);

  protected readonly weakSignal = WEAK_SIGNAL_DBM;
  protected readonly missedHeartbeats = MISSED_HEARTBEATS_FOR_OFFLINE;

  protected readonly detail = signal<ReaderDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly notFound = signal(false);

  protected readonly reader = computed(() => this.detail()?.reader);
  protected readonly space = computed(() => {
    const r = this.reader();
    return r ? this.catalog.byId().get(r.spaceId) : undefined;
  });
  protected readonly incidents = computed(() => this.detail()?.incidents ?? []);
  protected readonly openIncidents = computed(() => this.incidents().filter((i) => i.isOpen()));
  protected readonly recentTaps = computed(() => this.detail()?.recentTaps ?? []);

  /** De la más antigua a la más reciente (para el gráfico); la API las da al revés. */
  protected readonly telemetry = computed(() => [...(this.detail()?.telemetry ?? [])].reverse());
  protected readonly latest = computed(() => this.detail()?.telemetry[0]);
  protected readonly chartPoints = computed<LinePoint[]>(() =>
    this.telemetry().map((t) => ({ label: timePart(t.capturedAt), value: t.signalStrength })),
  );
  protected readonly newestFirst = computed(() => this.detail()?.telemetry ?? []);

  protected readonly draft = signal<ReaderConfigurationDraft>({ readerMode: null, communicationInterval: null, heartbeatInterval: null, firmwareVersion: '' });
  protected readonly configErrors = signal<ReaderFieldError[]>([]);
  protected readonly configMessages = computed(() => {
    this.lang.language();
    const result: Partial<Record<ReaderFieldError, string>> = {};
    for (const e of this.configErrors()) result[e] = this.translate.instant(`readers.errors.${e}`);
    return result;
  });
  protected readonly configDirty = computed(() => {
    const r = this.reader();
    return !!r && JSON.stringify(fromDraft(this.draft())) !== JSON.stringify(fromDraft(toDraft(r.configuration)));
  });
  protected readonly busy = signal(false);

  private live?: Subscription;
  private savedConfig: string | null = null;

  constructor() {
    if (this.catalog.spaces().length === 0) this.catalog.load().subscribe({ error: () => undefined });
    effect(() => {
      const id = this.readerId();
      untracked(() => this.watch(id));
    });
    // La configuración editable parte de la guardada, y se actualiza si cambia en el servidor sin cambios locales.
    effect(() => {
      const config = this.reader()?.configuration;
      if (!config) return;
      untracked(() => this.syncDraft(config));
    });
  }

  /** Primera carga y polling del detalle. */
  private watch(id: string): void {
    this.live?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.notFound.set(false);
    this.live = this.polling
      .every(() => this.store.detail(id), {
        intervalMs: POLL_INTERVALS.readers,
        destroyRef: this.destroyRef,
        onError: (error) => {
          if (this.detail()) return; // ya hay datos: se reintenta en la siguiente vuelta
          this.loading.set(false);
          if (toApiProblem(error).status === 404) {
            this.notFound.set(true);
            this.live?.unsubscribe();
          } else {
            this.failed.set(true);
          }
        },
      })
      .subscribe((d) => {
        this.detail.set(d);
        this.store.applyDetail(d);
        this.loading.set(false);
        this.failed.set(false);
      });
  }

  protected reload(): void {
    this.watch(this.readerId());
  }

  private syncDraft(config: ReaderConfiguration): void {
    const serialized = JSON.stringify(config);
    if (serialized === this.savedConfig) return;
    const hadLocalChanges = this.savedConfig !== null && this.configDirtyAgainst(this.savedConfig);
    this.savedConfig = serialized;
    if (!hadLocalChanges) this.draft.set(toDraft(config));
  }

  private configDirtyAgainst(saved: string): boolean {
    return JSON.stringify(fromDraft(this.draft())) !== JSON.stringify(fromDraft(toDraft(JSON.parse(saved) as ReaderConfiguration)));
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }

  protected elapsed(value: LocalDateTime | null) {
    return value && this.clock.ready() ? elapsedSince(this.clock.now(), value) : null;
  }

  protected uptime(seconds: number): string {
    return formatDuration(seconds / 60);
  }

  protected icon(action: ReaderAction): string {
    return this.actions.icon(action);
  }

  protected async run(action: ReaderAction): Promise<void> {
    const r = this.reader();
    if (!r) return;
    this.busy.set(true);
    const updated = await this.actions.run(r, action);
    if (updated) this.detail.update((d) => (d ? { ...d, reader: updated } : d));
    this.busy.set(false);
  }

  protected async saveConfiguration(): Promise<void> {
    const r = this.reader();
    if (!r) return;
    this.busy.set(true);
    const result = await this.store.updateConfiguration(r.id, fromDraft(this.draft()));
    this.busy.set(false);
    if (result.ok) {
      this.configErrors.set([]);
      this.savedConfig = JSON.stringify(result.value.configuration);
      this.detail.update((d) => (d ? { ...d, reader: result.value } : d));
      this.draft.set(toDraft(result.value.configuration));
      this.toast.success('readers.config.saved', { id: r.id });
      return;
    }
    const fieldErrors = readerFieldErrors(result.problem);
    this.configErrors.set(fieldErrors);
    this.toast.error(fieldErrors.length ? 'readers.config.invalid' : errorMessageKey(result.problem));
  }

  protected resetConfiguration(): void {
    const r = this.reader();
    if (r) this.draft.set(toDraft(r.configuration));
    this.configErrors.set([]);
  }

  protected async resolve(incident: Incident): Promise<void> {
    this.busy.set(true);
    const result = await this.store.resolveIncident(incident.id);
    this.busy.set(false);
    if (result.ok) {
      this.detail.update((d) => (d ? { ...d, incidents: d.incidents.map((i) => (i.id === incident.id ? result.value : i)) } : d));
      this.toast.success('readers.incidents.resolved');
    } else {
      this.toast.error(errorMessageKey(result.problem));
    }
  }
}
