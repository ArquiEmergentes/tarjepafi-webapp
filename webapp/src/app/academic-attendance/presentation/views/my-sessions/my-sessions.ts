import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { SpaceCatalog } from '../../../../space-facility/application/space-catalog.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { SimulatedClock } from '../../../../shared/application/simulated-clock.service';
import { LocalDateTime, addMinutes, isBefore, minutesBetween, toDisplayDate } from '../../../../shared/domain/date-time';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { TeacherWorkspace } from '../../../application/teacher-workspace.service';
import { SessionSummary } from '../../../domain/model/class-session-views';

/** D1 · Mis sesiones (US25): `GET /class-sessions/mine?date=` con su marca de docente y sus conteos. */
@Component({
  selector: 'tp-my-sessions',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, TranslatePipe, EmptyState, PageHeader, Skeleton, StatusBadge],
  templateUrl: './my-sessions.html',
  styleUrl: './my-sessions.scss',
})
export class MySessionsPage {
  private readonly workspace = inject(TeacherWorkspace);
  private readonly spaces = inject(SpaceCatalog);
  private readonly clock = inject(SimulatedClock);
  private readonly toast = inject(ToastService);
  protected readonly lang = inject(LanguageService);

  protected readonly now = this.clock.now;
  /** Día elegido; null = hoy según el reloj del campus (lo decide el backend). */
  private readonly selectedDay = signal<string | null>(null);
  protected readonly day = computed(() => this.selectedDay() ?? this.clock.today());
  protected readonly isToday = computed(() => this.selectedDay() === null || this.selectedDay() === this.clock.today());
  protected readonly sessions = signal<SessionSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly spaceById = this.spaces.byId;

  /** Próxima sesión: la primera del día que el backend aún no cerró. */
  protected readonly next = computed(() => (this.isToday() ? this.sessions().find((s) => !s.session.isFinished()) ?? null : null));

  constructor() {
    effect(() => {
      const day = this.selectedDay();
      untracked(() => void this.load(day));
    });
  }

  protected async load(day = this.selectedDay()): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      const [sessions] = await Promise.all([this.workspace.sessionsOn(day), firstValueFrom(this.spaces.load())]);
      this.sessions.set(sessions);
    } catch {
      this.failed.set(true);
      this.toast.errorWithRetry('common.loadError', () => void this.load());
    } finally {
      this.loading.set(false);
    }
  }

  protected shiftDay(days: number): void {
    if (!this.day()) return;
    this.selectedDay.set(addMinutes(`${this.day()}T00:00:00`, days * 1440).slice(0, 10));
  }

  protected today(): void {
    this.selectedDay.set(null);
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }

  /** Texto de apoyo según el estado que da el backend y la hora del campus: "Empieza en 10 min", "En curso"… */
  protected timing(s: SessionSummary): { key: string; n?: number } {
    const now = this.now();
    if (s.session.isFinished()) return { key: 'teacher.timing.finished' };
    if (s.session.status === 'IN_PROGRESS') return { key: 'teacher.timing.inProgress' };
    if (now && isBefore(now, s.session.scheduledStart)) return { key: 'teacher.timing.startsIn', n: minutesBetween(now, s.session.scheduledStart) };
    return { key: 'teacher.timing.open' };
  }

  protected attended(s: SessionSummary): number {
    return s.counts.present + s.counts.late;
  }
}
