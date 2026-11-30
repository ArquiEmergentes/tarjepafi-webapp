import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CREDENTIAL_STATUSES } from '../../../../credentials/domain/model/credential.entity';
import { READER_STATUSES } from '../../../../iot-monitoring/domain/model/reader.entity';
import { SpaceCatalog } from '../../../../space-facility/application/space-catalog.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { POLL_INTERVALS, PollingService } from '../../../../shared/application/polling.service';
import { LocalDateTime, toDisplayDate } from '../../../../shared/domain/date-time';
import { BarItem, BarList } from '../../../../shared/presentation/components/bar-list/bar-list';
import { ColumnChart, ColumnPoint } from '../../../../shared/presentation/components/column-chart/column-chart';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { KpiCard } from '../../../../shared/presentation/components/kpi-card/kpi-card';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge, badgeStyle } from '../../../../shared/presentation/components/status-badge/status-badge';
import { DashboardQuery, DashboardSnapshot } from '../../../application/dashboard.query';
import { DataRecord } from '../../../domain/model/data-record.entity';

/** Estados de asistencia en el orden en que se muestran. */
const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'JUSTIFIED', 'ABSENT', 'PENDING'] as const;

/**
 * A1 · Dashboard del día: `GET /dashboard?date=` con los conteos de lectores y credenciales y la ocupación de la
 * entrada del campus, actualizado cada 5 s. No calcula nada en el cliente.
 */
@Component({
  selector: 'tp-dashboard',
  imports: [
    DatePipe, RouterLink, MatButtonModule, MatIconModule, TranslatePipe,
    BarList, ColumnChart, EmptyState, KpiCard, PageHeader, Skeleton, StatusBadge,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardPage {
  private readonly query = inject(DashboardQuery);
  private readonly spaces = inject(SpaceCatalog);
  private readonly translate = inject(TranslateService);
  private readonly polling = inject(PollingService);
  protected readonly lang = inject(LanguageService);

  protected readonly data = signal<DashboardSnapshot | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly accessTotal = computed(() => {
    const a = this.data()?.access;
    return a ? a.granted + a.denied : 0;
  });
  protected readonly online = computed(() => {
    const r = this.data()?.readers.byStatus;
    return r ? r.ACTIVE + r.DEGRADED : 0;
  });

  /** Marcas de estudiantes del día por estado (último hecho de cada marca, según el backend). */
  protected readonly attendanceBars = computed<BarItem[]>(() => {
    this.lang.language();
    const d = this.data();
    if (!d) return [];
    return ATTENDANCE_STATUSES.map((status) => ({
      id: status,
      label: this.translate.instant(`status.attendance.${status}`),
      value: d.attendance.byStatus[status] ?? 0,
      ...badgeStyle('attendance', status),
    }));
  });

  protected readonly readerBars = computed<BarItem[]>(() => {
    this.lang.language();
    const d = this.data();
    if (!d) return [];
    return READER_STATUSES.map((status) => ({
      id: status,
      label: this.translate.instant(`status.reader.${status}`),
      value: d.readers.byStatus[status],
      ...badgeStyle('reader', status),
    }));
  });

  protected readonly credentialBars = computed<BarItem[]>(() => {
    this.lang.language();
    const d = this.data();
    if (!d) return [];
    return CREDENTIAL_STATUSES.map((status) => ({
      id: status,
      label: this.translate.instant(`status.credential.${status}`),
      value: d.credentials.byStatus[status],
      caption: `${d.credentials.total ? Math.round((d.credentials.byStatus[status] / d.credentials.total) * 100) : 0} %`,
      ...badgeStyle('credential', status),
    }));
  });

  protected readonly hourColumns = computed<ColumnPoint[]>(() => {
    this.lang.language();
    return (this.data()?.readings.byHour ?? []).map((h) => ({
      label: `${h.hour}h`,
      value: h.count,
      tooltip: this.translate.instant('dashboard.hourTooltip', { hour: h.hour, count: h.count }),
    }));
  });

  constructor() {
    if (this.spaces.spaces().length === 0) this.spaces.load().subscribe({ error: () => undefined });
    this.polling
      .every(() => this.query.snapshot(), {
        intervalMs: POLL_INTERVALS.dashboard,
        destroyRef: inject(DestroyRef),
        onError: () => {
          this.loading.set(false);
          if (!this.data()) this.failed.set(true);
        },
      })
      .subscribe((snapshot) => {
        this.data.set(snapshot);
        this.loading.set(false);
        this.failed.set(false);
      });
  }

  /** Reintento manual tras un error: el polling sigue en marcha, solo se muestra la carga. */
  protected load(): void {
    this.failed.set(false);
    this.loading.set(true);
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }

  protected spaceName(spaceId: unknown): string {
    const id = typeof spaceId === 'string' ? spaceId : '';
    return this.spaces.byId().get(id)?.name ?? id;
  }

  /** Datos de una lectura reciente (`CARD_READING`): UID, resultado y motivo. */
  protected reading(r: DataRecord): { uid: string; outcome: string; reason: string | null; spaceId: string } {
    const p = r.payload;
    return {
      uid: String(p['cardUid'] ?? ''),
      outcome: String(p['outcome'] ?? ''),
      reason: typeof p['reason'] === 'string' ? p['reason'] : null,
      spaceId: String(p['spaceId'] ?? ''),
    };
  }
}
