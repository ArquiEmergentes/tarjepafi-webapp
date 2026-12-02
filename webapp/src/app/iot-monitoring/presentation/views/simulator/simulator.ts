import { Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { CredentialDirectory } from '../../../../credentials/application/credential-directory.service';
import { Credential } from '../../../../credentials/domain/model/credential.entity';
import { SpaceCatalog } from '../../../../space-facility/application/space-catalog.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { POLL_INTERVALS, PollingService } from '../../../../shared/application/polling.service';
import { DEMO_CLOCK_START, SimulatedClock } from '../../../../shared/application/simulated-clock.service';
import { LocalDateTime, elapsedSince, toDisplayDate, toInputValue } from '../../../../shared/domain/date-time';
import { errorMessageKey, toApiProblem } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { FieldError } from '../../../../shared/presentation/components/field-error/field-error';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { NfcSimulator } from '../../../application/nfc-simulator.service';
import { LiveTaps } from '../../components/live-taps/live-taps';
import { ReaderScreen } from '../../components/reader-screen/reader-screen';
import { ReadersStore } from '../../../application/readers.store';
import { CardTapEvent } from '../../../domain/model/card-tap-event.entity';

/** Tarjetas de la demo con Wokwi (`FRONTEND_HANDOFF.md` §6). */
const DEMO_CARDS = [
  { key: 'student', uid: '01:02:03:04' },
  { key: 'teacher', uid: '04:11:22:33' },
  { key: 'staff', uid: '11:22:33:44' },
  { key: 'blocked', uid: '55:66:77:88' },
  { key: 'unregistered', uid: 'AA:BB:CC:DD' },
] as const;

/** Lectores de la demo: aula A-301, torniquetes, puertas y el cubículo con reserva. */
const DEMO_READERS = [
  'RDR-A-301', 'RDR-T-001', 'RDR-T-002', 'RDR-T-003',
  'RDR-D-001', 'RDR-D-002', 'RDR-D-003', 'RDR-D-004', 'RDR-D-005', 'RDR-D-006', 'RDR-K-003',
];

/**
 * A5 · Simulador de lector NFC: solo interfaz. "Pasar tarjeta" llama a `POST /iot/readers/{id}/taps` y el backend
 * aplica las reglas; la pantalla muestra el `displayMessage` con el color de su `tone`. El historial en vivo
 * incluye las lecturas de Wokwi (`source: READER`) igual que las del simulador.
 */
@Component({
  selector: 'tp-simulator',
  imports: [
    DatePipe, FormsModule, RouterLink, MatAutocompleteModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, MatSelectModule, MatTooltipModule, TranslatePipe,
    EmptyState, FieldError, PageHeader, Skeleton, StatusBadge, LiveTaps, ReaderScreen,
  ],
  templateUrl: './simulator.html',
  styleUrl: './simulator.scss',
})
export class SimulatorPage implements OnInit {
  private readonly simulator = inject(NfcSimulator);
  private readonly readersStore = inject(ReadersStore);
  private readonly directory = inject(CredentialDirectory);
  private readonly spaces = inject(SpaceCatalog);
  private readonly clock = inject(SimulatedClock);
  private readonly polling = inject(PollingService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly lang = inject(LanguageService);

  protected readonly demoCards = DEMO_CARDS;
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly clockBusy = signal(false);

  protected readonly readers = this.readersStore.readers;
  protected readonly history = this.simulator.history;
  protected readonly now = this.clock.now;

  protected readonly readerId = signal<string>('RDR-A-301');
  protected readonly uidInput = signal('');
  protected readonly uidError = signal<string | null>(null);
  protected readonly clockInput = signal('');
  /** Lecturas anteriores a abrir la pantalla no se muestran en la pantalla del lector. */
  private readonly sinceCursor = signal<number | null>(null);

  private readonly cards = signal<Credential[]>([]);
  protected readonly reader = computed(() => this.readers().find((r) => r.id === this.readerId()));
  protected readonly space = computed(() => {
    const r = this.reader();
    return r ? this.spaces.byId().get(r.spaceId) : undefined;
  });
  protected readonly demoReaders = computed(() => {
    const byId = new Map(this.readers().map((r) => [r.id, r]));
    return DEMO_READERS.map((id) => byId.get(id)).filter((r) => !!r);
  });
  protected readonly cardByUid = computed(() => new Map(this.cards().map((c) => [c.cardUid.toUpperCase(), c])));
  protected readonly cardOptions = computed(() => {
    const term = this.uidInput().trim().toLowerCase();
    const list = this.cards();
    const filtered = term
      ? list.filter((c) => [c.cardUid, c.holder?.fullName, c.holder?.code].some((v) => v?.toLowerCase().includes(term)))
      : list;
    return filtered.slice(0, 40);
  });
  protected readonly selectedCard = computed(() => this.cardByUid().get(this.uidInput().trim().toUpperCase()) ?? null);

  /** Lo que muestra la pantalla: la lectura más reciente de este lector desde que se abrió el simulador. */
  protected readonly screen = computed<CardTapEvent | null>(() => {
    const since = this.sinceCursor();
    if (since === null) return null;
    return this.history().find((e) => e.readerId === this.readerId() && Number(e.cursor) > since) ?? null;
  });

  private readonly live = signal(false);

  constructor() {
    // La pantalla del lector muestra lecturas a partir de la más reciente que había al abrir el simulador.
    effect(() => {
      if (!this.live() || !this.simulator.historyLoaded() || untracked(() => this.sinceCursor()) !== null) return;
      this.sinceCursor.set(Math.max(0, ...untracked(() => this.history()).map((e) => Number(e.cursor))));
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      await Promise.all([this.readersStore.load(), firstValueFrom(this.spaces.load())]);
      if (this.readersStore.loadError()) throw new Error('readers');
      this.cards.set(
        (await this.directory.credentials()).sort((a, b) => (a.holder?.fullName ?? '~').localeCompare(b.holder?.fullName ?? '~')),
      );
      this.clockInput.set(toInputValue(this.now()));
      this.startLive();
    } catch {
      this.failed.set(true);
      this.toast.errorWithRetry('common.loadError', () => void this.load());
    } finally {
      this.loading.set(false);
    }
  }

  /** Historial cada 2 s (simulador y Wokwi) y estado de los lectores cada 5 s. */
  private startLive(): void {
    if (this.live()) return;
    this.simulator.watch(this.destroyRef, () => undefined);
    this.polling
      .every(() => this.readersStore.snapshot(), { intervalMs: POLL_INTERVALS.readers, destroyRef: this.destroyRef, immediate: false })
      .subscribe((data) => this.readersStore.apply(data));
    this.live.set(true);
  }

  // ---------- Hora del campus ----------

  protected async moveClock(minutes: number): Promise<void> {
    await this.runClock(() => this.clock.advance(minutes));
  }

  protected async applyClock(): Promise<void> {
    const value = this.clockInput();
    if (value) await this.runClock(() => this.clock.moveTo(value));
  }

  protected async resetClock(): Promise<void> {
    await this.runClock(() => this.clock.moveTo(DEMO_CLOCK_START));
  }

  private async runClock(action: () => Promise<ReturnType<typeof toApiProblem> | null>): Promise<void> {
    this.clockBusy.set(true);
    const problem = await action();
    this.clockBusy.set(false);
    if (problem) {
      this.toast.error(problem.status === 409 ? 'clock.notSimulated' : errorMessageKey(problem));
      return;
    }
    this.clockInput.set(toInputValue(this.now()));
    this.toast.info('simulator.clock.moved', { time: this.now().replace('T', ' ').slice(0, 16) });
  }

  // ---------- Lectura ----------

  protected useCard(uid: string): void {
    this.uidInput.set(uid);
    this.uidError.set(null);
  }

  protected useReader(id: string): void {
    this.readerId.set(id);
  }

  /** "Pasar tarjeta": el backend resuelve la lectura; si tarda, se espera su resultado. */
  protected async tap(): Promise<void> {
    const uid = this.uidInput().trim();
    if (!uid) return;
    this.uidError.set(null);
    this.busy.set(true);
    try {
      await this.simulator.tap(this.readerId(), uid);
    } catch (error) {
      const problem = toApiProblem(error);
      if (problem.code === 'INVALID_CARD_UID') this.uidError.set('errors.INVALID_CARD_UID');
      else this.toast.errorWithRetry(errorMessageKey(problem), () => void this.tap());
    } finally {
      this.busy.set(false);
    }
  }

  // ---------- Presentación ----------

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }

  protected elapsed(value: LocalDateTime | null) {
    return value && this.clock.ready() ? elapsedSince(this.now(), value) : null;
  }

  protected readonly readerNameFn = (id: string): string => this.readerName(id);
  /** En la tabla va también el código: hay titulares con el mismo nombre. */
  protected readonly holderNameFn = (uid: string): string | null => {
    const holder = this.cardByUid().get(uid.toUpperCase())?.holder;
    return holder ? `${holder.fullName} · ${holder.code}` : null;
  };

  protected readerName(id: string): string {
    return this.readers().find((r) => r.id === id)?.name ?? id;
  }

  protected holderName(uid: string): string | null {
    return this.cardByUid().get(uid.toUpperCase())?.holder?.fullName ?? null;
  }

}
