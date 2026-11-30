import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../shared/application/language.service';
import { LocalDateTime, toDisplayDate } from '../../../../shared/domain/date-time';
import { errorMessageKey } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { FieldError } from '../../../../shared/presentation/components/field-error/field-error';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { ReportsStore } from '../../../application/reports.store';
import { REPORT_TYPES, Report, ReportType } from '../../../domain/model/report.entity';
import { downloadCsv, reportToCsv } from '../../report-csv';

/**
 * A7 · Reportes: `POST /reports/{tipo}` (202) y espera hasta GENERATED, lista `GET /reports` y CSV en el navegador.
 * Sin fechas, el backend usa la semana, el mes o el ciclo que contiene hoy según el reloj del campus.
 */
@Component({
  selector: 'tp-report-list',
  imports: [
    DatePipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule,
    MatSelectModule, MatTooltipModule, TranslatePipe, EmptyState, FieldError, PageHeader, Skeleton, StatusBadge,
  ],
  templateUrl: './report-list.html',
  styleUrl: './report-list.scss',
})
export class ReportListPage implements OnInit {
  private readonly store = inject(ReportsStore);
  private readonly toast = inject(ToastService);
  protected readonly lang = inject(LanguageService);

  protected readonly types = REPORT_TYPES;
  protected readonly reports = this.store.reports;
  protected readonly loading = computed(() => this.store.loading() && !this.store.loaded());
  protected readonly failed = computed(() => this.store.loadError() && !this.store.loaded());

  protected readonly type = signal<ReportType>('WEEKLY');
  protected readonly start = signal('');
  protected readonly end = signal('');
  /** Clave i18n del error del periodo. */
  protected readonly periodError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly exportingId = signal<string | null>(null);

  ngOnInit(): void {
    void this.reload();
  }

  protected async reload(): Promise<void> {
    await this.store.load();
    if (this.store.loadError()) this.toast.errorWithRetry('common.loadError', () => void this.reload());
  }

  protected onType(type: ReportType): void {
    this.type.set(type);
  }

  protected async generate(): Promise<void> {
    this.busy.set(true);
    // Una sola fecha no alcanza: el periodo va completo o lo elige el backend.
    if (!!this.start() !== !!this.end()) {
      this.busy.set(false);
      this.periodError.set('reports.errors.BOTH_DATES');
      return;
    }
    const result = await this.store.generate(this.type(), this.start() || undefined, this.end() || undefined);
    this.busy.set(false);
    if (result.ok) {
      this.periodError.set(null);
      this.toast.info('reports.generating');
    } else if (result.problem.code === 'INVALID_PERIOD' || result.problem.code === 'VALIDATION_FAILED') {
      this.periodError.set('errors.INVALID_PERIOD');
    } else {
      this.toast.error(errorMessageKey(result.problem));
    }
  }

  protected async export(report: Report): Promise<void> {
    this.exportingId.set(report.id);
    try {
      const detail = await this.store.detail(report.id);
      downloadCsv(`tarjepafi-${report.reportType.toLowerCase()}-${report.periodStart.slice(0, 10)}.csv`, reportToCsv(detail.report, detail.days));
    } catch {
      this.toast.error('reports.exportError');
    } finally {
      this.exportingId.set(null);
    }
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }
}
