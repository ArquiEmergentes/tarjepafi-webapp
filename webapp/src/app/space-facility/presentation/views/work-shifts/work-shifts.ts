import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { CredentialsStore } from '../../../../credentials/application/credentials.store';
import { CardHolder } from '../../../../credentials/domain/model/card-holder.entity';
import { LanguageService } from '../../../../shared/application/language.service';
import { SimulatedClock } from '../../../../shared/application/simulated-clock.service';
import { LocalDateTime, formatDuration, toDisplayDate } from '../../../../shared/domain/date-time';
import { errorMessageKey, toApiProblem } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { KpiCard } from '../../../../shared/presentation/components/kpi-card/kpi-card';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { StaffAttendanceService } from '../../../application/space-management.service';
import { CampusPresences } from '../../../domain/model/reservation.entity';
import { WorkShift } from '../../../domain/model/work-shift.entity';

/**
 * A10 · Jornadas del personal (US19, US24): `GET /work-shifts` con filtros y, para un trabajador, sus estadías en
 * el campus con el total de horas (`GET /card-holders/{id}/campus-presences`). Las abre y cierra el backend.
 */
@Component({
  selector: 'tp-work-shifts',
  imports: [
    DatePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule,
    TranslatePipe, EmptyState, KpiCard, PageHeader, Skeleton, StatusBadge,
  ],
  templateUrl: './work-shifts.html',
  styleUrls: ['../facility-page.scss'],
})
export class WorkShiftsPage implements OnInit {
  private readonly service = inject(StaffAttendanceService);
  private readonly credentials = inject(CredentialsStore);
  private readonly clock = inject(SimulatedClock);
  protected readonly lang = inject(LanguageService);

  protected readonly staff = signal<CardHolder[]>([]);
  protected readonly staffById = computed(() => new Map(this.staff().map((h) => [h.id, h])));

  protected readonly holderId = signal<string>('ALL');
  protected readonly status = signal<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  protected readonly date = signal('');
  protected readonly shifts = signal<WorkShift[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  /** Mensaje del error de la API al cargar las jornadas. */
  protected readonly failedKey = signal('common.loadError');
  private readonly ready = signal(false);

  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly presences = signal<CampusPresences | null>(null);
  protected readonly presencesLoading = signal(false);
  protected readonly presencesError = signal<string | null>(null);

  protected readonly openCount = computed(() => this.shifts().filter((s) => s.isOpen()).length);
  protected readonly workedTotal = computed(() => formatDuration(this.shifts().reduce((n, s) => n + (s.workedMinutes ?? 0), 0)));
  protected readonly selectedHolder = computed(() => (this.holderId() === 'ALL' ? null : this.staffById().get(this.holderId()) ?? null));

  constructor() {
    effect(() => {
      const filters = { holderId: this.holderId(), status: this.status(), date: this.date() };
      if (this.ready()) untracked(() => void this.loadShifts(filters));
    });
    effect(() => {
      const holder = this.selectedHolder();
      const range = { from: this.from(), to: this.to() };
      if (this.ready()) untracked(() => (holder ? void this.loadPresences(holder.id, range.from, range.to) : this.presences.set(null)));
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.staff.set(await this.credentials.searchHolders('', 'STAFF'));
    } catch {
      // sin la lista de trabajadores se muestran los códigos
    }
    const today = this.clock.today() || (await this.clock.refresh())?.slice(0, 10) || '';
    // El filtro de fecha empieza vacío: hoy `GET /work-shifts?date=` responde 500 en el backend (pendiente reportado).
    this.from.set(today);
    this.to.set(today);
    this.ready.set(true);
  }

  protected async loadShifts(f = { holderId: this.holderId(), status: this.status(), date: this.date() }): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      this.shifts.set(
        await this.service.shifts({
          cardHolderId: f.holderId === 'ALL' ? null : f.holderId,
          status: f.status === 'ALL' ? null : f.status,
          date: f.date || null,
        }),
      );
    } catch (error) {
      this.failed.set(true);
      this.failedKey.set(errorMessageKey(toApiProblem(error)));
    } finally {
      this.loading.set(false);
    }
  }

  /** Estadías del rango (días completos). `400 INVALID_RANGE` si "desde" es posterior a "hasta". */
  private async loadPresences(holderId: string, from: string, to: string): Promise<void> {
    this.presencesLoading.set(true);
    this.presencesError.set(null);
    const result = await this.service.presences(holderId, from ? `${from}T00:00:00` : null, to ? `${to}T23:59:59` : null);
    this.presencesLoading.set(false);
    if (result.ok) this.presences.set(result.value);
    else {
      this.presences.set(null);
      this.presencesError.set(errorMessageKey(result.problem));
    }
  }

  protected holderName(id: string): string {
    const h = this.staffById().get(id);
    return h ? h.fullName : id;
  }

  protected holderCode(id: string): string {
    return this.staffById().get(id)?.code ?? '';
  }

  protected duration(minutes: number | null): string {
    return minutes === null ? '—' : formatDuration(minutes);
  }

  protected toDate(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }
}
