import { Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { CredentialDirectory } from '../../../../credentials/application/credential-directory.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { POLL_INTERVALS, PollingService } from '../../../../shared/application/polling.service';
import { SimulatedClock } from '../../../../shared/application/simulated-clock.service';
import { LocalDateTime, addMinutes, toDisplayDate, toInputValue } from '../../../../shared/domain/date-time';
import { errorMessageKey, toApiProblem } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { DialogService } from '../../../../shared/presentation/services/dialog.service';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { SpaceCatalog } from '../../../application/space-catalog.service';
import { ReservationsService } from '../../../application/space-management.service';
import { Reservation } from '../../../domain/model/reservation.entity';
import { ReservationDialog, ReservationDialogData } from '../../components/reservation-dialog/reservation-dialog';

/**
 * A9 · Reservas (US03, US28). Reservas en curso (polling cada 5 s), reservas de un espacio en un rango, detalle,
 * cancelación y alta para un titular. El check-in con la tarjeta y la liberación a los 10 minutos son del backend.
 */
@Component({
  selector: 'tp-reservations',
  imports: [
    DatePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule,
    MatSelectModule, TranslatePipe, EmptyState, PageHeader, Skeleton, StatusBadge,
  ],
  templateUrl: './reservations.html',
  styleUrls: ['../facility-page.scss', './reservations.scss'],
})
export class ReservationsPage implements OnInit {
  private readonly reservations = inject(ReservationsService);
  private readonly catalog = inject(SpaceCatalog);
  private readonly directory = inject(CredentialDirectory);
  private readonly clock = inject(SimulatedClock);
  private readonly polling = inject(PollingService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly lang = inject(LanguageService);

  protected readonly spaces = this.catalog.spaces;
  protected readonly spaceById = this.catalog.byId;
  protected readonly holders = this.directory.holdersById;
  protected readonly reservableSpaces = computed(() => this.spaces().filter((s) => s.requiresReservation()));

  protected readonly active = signal<Reservation[]>([]);
  protected readonly activeLoaded = signal(false);

  protected readonly spaceId = signal<string | null>(null);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly list = signal<Reservation[]>([]);
  protected readonly listLoading = signal(false);
  protected readonly listFailed = signal(false);

  protected readonly selected = signal<Reservation | null>(null);
  protected readonly busyId = signal<string | null>(null);

  constructor() {
    // Al elegir espacio o fechas se vuelven a pedir sus reservas.
    effect(() => {
      const spaceId = this.spaceId();
      const from = this.from();
      const to = this.to();
      if (spaceId) untracked(() => void this.loadList(spaceId, from, to));
    });
  }

  async ngOnInit(): Promise<void> {
    this.polling
      .every(() => this.reservations.activeStream(), { intervalMs: POLL_INTERVALS.readers, destroyRef: this.destroyRef })
      .subscribe((list) => {
        this.active.set(list);
        this.activeLoaded.set(true);
      });
    try {
      await Promise.all([firstValueFrom(this.catalog.load()), this.directory.ensureHolders()]);
    } catch {
      this.toast.error('common.loadError');
    }
    const today = this.clock.today() || (await this.clock.refresh())?.slice(0, 10) || '';
    this.from.set(today);
    this.to.set(today);
    this.spaceId.set(this.reservableSpaces()[0]?.id ?? this.spaces()[0]?.id ?? null);
  }

  /** `GET /spaces/{id}/reservations?from=&to=` con el día completo de cada fecha. */
  protected async loadList(spaceId = this.spaceId(), from = this.from(), to = this.to()): Promise<void> {
    if (!spaceId) return;
    this.listLoading.set(true);
    this.listFailed.set(false);
    try {
      this.list.set(await this.reservations.forSpace(spaceId, from ? `${from}T00:00:00` : null, to ? `${to}T23:59:59` : null));
    } catch (error) {
      this.list.set([]);
      const problem = toApiProblem(error);
      if (problem.code === 'INVALID_RANGE') this.toast.error(errorMessageKey(problem));
      else this.listFailed.set(true);
    } finally {
      this.listLoading.set(false);
    }
  }

  protected async create(): Promise<void> {
    const now = this.clock.now();
    // Propuesta para el formulario: la próxima media hora del campus, por una hora (el backend valida el horario).
    const start = now ? addMinutes(`${now.slice(0, 14)}00:00`, Number(now.slice(14, 16)) < 30 ? 30 : 60) : '';
    const created = await firstValueFrom(
      this.dialogs.open<ReservationDialog, ReservationDialogData, Reservation>(
        ReservationDialog,
        { spaces: this.spaces(), spaceId: this.spaceId(), start: toInputValue(start), end: start ? toInputValue(addMinutes(start, 60)) : '' },
        { width: '560px' },
      ),
    );
    if (!created) return;
    this.toast.success('reservations.create.done', { code: created.reservationCode });
    this.selected.set(created);
    if (created.spaceId === this.spaceId()) void this.loadList();
  }

  /** Detalle actualizado desde `GET /reservations/{id}`. */
  protected async open(r: Reservation): Promise<void> {
    this.busyId.set(r.id);
    const result = await this.reservations.get(r.id);
    this.busyId.set(null);
    if (result.ok) this.selected.set(result.value);
    else this.toast.error(errorMessageKey(result.problem));
  }

  protected async cancel(r: Reservation): Promise<void> {
    const confirmed = await firstValueFrom(
      this.dialogs.confirm({
        title: 'reservations.cancel.title',
        message: 'reservations.cancel.message',
        params: { code: r.reservationCode },
        confirmLabel: 'reservations.cancel.confirm',
        destructive: true,
        icon: 'event_busy',
      }),
    );
    if (!confirmed) return;
    this.busyId.set(r.id);
    const result = await this.reservations.cancel(r.id);
    this.busyId.set(null);
    if (!result.ok) {
      this.toast.error(errorMessageKey(result.problem));
      return;
    }
    this.toast.success('reservations.cancel.done', { code: r.reservationCode });
    this.list.update((list) => list.map((x) => (x.id === r.id ? result.value : x)));
    if (this.selected()?.id === r.id) this.selected.set(result.value);
  }

  protected holderName(id: string): string {
    const h = this.holders().get(id);
    return h ? `${h.fullName} · ${h.code}` : id;
  }

  protected spaceName(id: string): string {
    const s = this.spaceById().get(id);
    return s ? `${s.code} · ${s.name}` : id;
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }
}
