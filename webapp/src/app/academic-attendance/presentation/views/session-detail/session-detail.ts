import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { SpaceCatalog } from '../../../../space-facility/application/space-catalog.service';
import { LanguageService } from '../../../../shared/application/language.service';
import { POLL_INTERVALS, PollingService } from '../../../../shared/application/polling.service';
import { LocalDateTime, formatDuration, toDisplayDate } from '../../../../shared/domain/date-time';
import { errorMessageKey, toApiProblem } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { KpiCard } from '../../../../shared/presentation/components/kpi-card/kpi-card';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { DialogService } from '../../../../shared/presentation/services/dialog.service';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { TeacherWorkspace } from '../../../application/teacher-workspace.service';
import { RosterRow, SessionDetail } from '../../../domain/model/class-session-views';
import {
  EditAttendanceDialog,
  EditAttendanceDialogData,
  EditAttendanceDialogResult,
} from '../../components/edit-attendance-dialog/edit-attendance-dialog';

/**
 * D2 · Sesión de clase en vivo. Carga `GET /class-sessions/{id}` (roster y conteos) y hace polling de
 * `/attendance?after=` cada 2 s; cuando llega una marca nueva vuelve a leer el detalle (una marca que cambia
 * conserva su cursor). Editar, justificar y confirmar pendientes son llamadas a la API.
 */
@Component({
  selector: 'tp-session-detail',
  imports: [
    DatePipe, RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, TranslatePipe,
    EmptyState, KpiCard, PageHeader, Skeleton, StatusBadge,
  ],
  templateUrl: './session-detail.html',
  styleUrl: './session-detail.scss',
})
export class SessionDetailPage {
  /** Parámetro de ruta `:sessionId`. */
  readonly sessionId = input.required<string>();

  private readonly workspace = inject(TeacherWorkspace);
  private readonly spaces = inject(SpaceCatalog);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly polling = inject(PollingService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly lang = inject(LanguageService);

  protected readonly detail = signal<SessionDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly notFound = signal<'NOT_FOUND' | 'NOT_YOURS' | null>(null);
  protected readonly busy = signal(false);
  protected readonly spaceById = this.spaces.byId;

  protected readonly notStarted = computed(() => this.detail()?.session.isScheduled() ?? false);
  protected readonly hasRecords = computed(() => (this.detail()?.roster ?? []).some((r) => r.record !== null));
  protected readonly attendanceRate = computed(() => {
    const c = this.detail()?.counts;
    if (!c || c.total === 0) return 0;
    return Math.round(((c.present + c.late) / c.total) * 100);
  });

  private live?: Subscription;

  constructor() {
    if (this.spaces.spaces().length === 0) this.spaces.load().subscribe({ error: () => undefined });
    effect(() => {
      const id = this.sessionId();
      untracked(() => void this.open(id));
    });
  }

  private async open(id: string): Promise<void> {
    this.live?.unsubscribe();
    this.detail.set(null);
    await this.load(id);
    if (this.detail()) this.watch(id);
  }

  protected async load(id = this.sessionId()): Promise<void> {
    if (!this.detail()) this.loading.set(true);
    this.failed.set(false);
    this.notFound.set(null);
    try {
      this.detail.set(await this.workspace.sessionDetail(id));
    } catch (error) {
      const problem = toApiProblem(error);
      if (problem.code === 'SESSION_NOT_FOUND' || problem.status === 404) this.notFound.set('NOT_FOUND');
      else if (problem.code === 'NOT_YOUR_SESSION') this.notFound.set('NOT_YOURS');
      else if (!this.detail()) {
        this.failed.set(true);
        this.toast.errorWithRetry('common.loadError', () => void this.open(id));
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** Polling de marcas nuevas: la primera página fija el cursor; lo que llega después recarga el detalle. */
  private watch(id: string): void {
    let first = true;
    this.live = this.polling
      .cursor((after) => this.workspace.attendancePage(id, after), { intervalMs: POLL_INTERVALS.liveSession, destroyRef: this.destroyRef })
      .subscribe((page) => {
        if (!first && page.items.length > 0) void this.load(id);
        first = false;
      });
  }

  protected date(value: LocalDateTime | null | undefined): Date | null {
    return toDisplayDate(value);
  }

  protected duration(minutes: number | null): string {
    return minutes === null ? '—' : formatDuration(minutes);
  }

  protected edit(row: RosterRow): Promise<void> {
    return this.changeAttendance(row, 'edit');
  }

  protected justify(row: RosterRow): Promise<void> {
    return this.changeAttendance(row, 'justify');
  }

  private async changeAttendance(row: RosterRow, mode: 'edit' | 'justify'): Promise<void> {
    const detail = this.detail();
    if (!detail) return;
    const input = await firstValueFrom(
      this.dialogs.open<EditAttendanceDialog, EditAttendanceDialogData, EditAttendanceDialogResult>(
        EditAttendanceDialog,
        { studentName: row.fullName, studentCode: row.code, current: row.record?.status ?? null, mode },
        { width: '520px' },
      ),
    );
    if (!input) return;
    this.busy.set(true);
    const result =
      mode === 'justify' || !input.status
        ? await this.workspace.justify(detail.session.id, row.cardHolderId, input.reason)
        : await this.workspace.editAttendance(detail.session.id, row.cardHolderId, input.status, input.reason);
    this.busy.set(false);
    if (result.ok) {
      this.toast.success(mode === 'justify' ? 'teacher.justify.done' : 'teacher.edit.done', { name: row.fullName });
      await this.load();
    } else {
      this.toast.error(errorMessageKey(result.problem));
    }
  }

  protected async confirmPending(): Promise<void> {
    const detail = this.detail();
    if (!detail) return;
    const confirmed = await firstValueFrom(
      this.dialogs.confirm({
        title: 'teacher.session.confirmPendingTitle',
        message: 'teacher.session.confirmPendingMessage',
        params: { count: detail.counts.pending },
        confirmLabel: 'teacher.session.confirmPending',
        icon: 'task_alt',
      }),
    );
    if (!confirmed) return;
    this.busy.set(true);
    const result = await this.workspace.confirmPending(detail.session.id);
    this.busy.set(false);
    if (result.ok) {
      this.toast.success('teacher.session.pendingConfirmed', { count: result.value });
      await this.load();
    } else {
      this.toast.error(errorMessageKey(result.problem));
    }
  }
}
