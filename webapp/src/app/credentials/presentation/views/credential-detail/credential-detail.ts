import { Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../shared/application/language.service';
import { SESSION_PORT } from '../../../../shared/application/session.port';
import { LocalDateTime, toDisplayDate } from '../../../../shared/domain/date-time';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { toApiProblem } from '../../../../shared/infrastructure/api-error';
import { CredentialRow, CredentialsStore, toRow } from '../../../application/credentials.store';
import { Credential, CredentialAction } from '../../../domain/model/credential.entity';
import { CredentialStatusChange, SYSTEM_ACTOR } from '../../../domain/model/credential-status-change.entity';
import { CredentialPermissions } from '../../components/credential-permissions/credential-permissions';
import { CredentialActions } from '../../credential-actions.service';

/**
 * A2 · Detalle de credencial (`GET /credentials/{id}`): acciones según `availableActions`, titular,
 * historial (`/history`) y permisos.
 */
@Component({
  selector: 'tp-credential-detail',
  imports: [
    DatePipe, RouterLink, MatButtonModule, MatIconModule, MatTabsModule, TranslatePipe,
    EmptyState, PageHeader, Skeleton, StatusBadge, CredentialPermissions,
  ],
  templateUrl: './credential-detail.html',
  styleUrl: './credential-detail.scss',
})
export class CredentialDetailPage {
  /** Parámetro de ruta `:credentialId`. */
  readonly credentialId = input.required<string>();

  private readonly store = inject(CredentialsStore);
  private readonly actions = inject(CredentialActions);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SESSION_PORT);
  protected readonly lang = inject(LanguageService);

  protected readonly row = signal<CredentialRow | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly history = signal<CredentialStatusChange[]>([]);
  protected readonly historyLoading = signal(true);
  protected readonly historyFailed = signal(false);
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      const id = this.credentialId();
      void this.reload(id);
      void this.loadHistory(id);
    });
  }

  protected async reload(id = this.credentialId()): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      this.row.set(await this.store.get(id));
    } catch (error) {
      // 404 CREDENTIAL_NOT_FOUND → estado "no encontrada"; el resto, error con reintento.
      if (toApiProblem(error).status === 404) {
        this.row.set(null);
      } else {
        this.failed.set(true);
        this.toast.errorWithRetry('common.loadError', () => void this.reload(id));
      }
    } finally {
      this.loading.set(false);
    }
  }

  protected async loadHistory(id: string): Promise<void> {
    this.historyLoading.set(true);
    this.historyFailed.set(false);
    try {
      this.history.set(await this.store.history(id));
    } catch {
      this.historyFailed.set(true);
    } finally {
      this.historyLoading.set(false);
    }
  }

  protected date(value: LocalDateTime | null): Date | null {
    return toDisplayDate(value);
  }

  protected actorLabel(change: CredentialStatusChange): string {
    if (change.changedBy === SYSTEM_ACTOR) return 'credentials.history.system';
    const me = this.session.user();
    return me && me.id === change.changedBy ? me.fullName : change.changedBy;
  }

  protected async run(action: CredentialAction): Promise<void> {
    const row = this.row();
    if (!row) return;
    this.busy.set(true);
    await this.applyUpdate(await this.actions.run(row, action));
    this.busy.set(false);
  }

  protected async link(): Promise<void> {
    const row = this.row();
    if (!row) return;
    this.busy.set(true);
    await this.applyUpdate(await this.actions.link(row));
    this.busy.set(false);
  }

  /** Muestra la tarjeta que devolvió la API y recarga el historial que escribió el backend. */
  private async applyUpdate(updated: Credential | null): Promise<void> {
    if (!updated) return;
    this.row.set(toRow(updated));
    await this.loadHistory(updated.id);
  }
}
