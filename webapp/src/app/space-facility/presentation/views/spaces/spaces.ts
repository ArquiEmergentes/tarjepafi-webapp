import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { errorMessageKey } from '../../../../shared/infrastructure/api-error';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { KpiCard } from '../../../../shared/presentation/components/kpi-card/kpi-card';
import { PageHeader } from '../../../../shared/presentation/components/page-header/page-header';
import { Pagination } from '../../../../shared/presentation/components/pagination/pagination';
import { Skeleton } from '../../../../shared/presentation/components/skeleton/skeleton';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { DialogService } from '../../../../shared/presentation/services/dialog.service';
import { ToastService } from '../../../../shared/presentation/services/toast.service';
import { SpaceCatalog } from '../../../application/space-catalog.service';
import { SpaceManagement } from '../../../application/space-management.service';
import { ACCESS_POLICIES, SPACE_TYPES, Space } from '../../../domain/model/space.entity';
import { SpaceDialog, SpaceDialogData } from '../../components/space-dialog/space-dialog';

const PAGE_SIZE = 12;

/**
 * A8 · Espacios (US06, US12): `GET /spaces`, alta (`POST /spaces`), mantenimiento (`PATCH .../status`) y política de
 * acceso con roles (`PATCH .../access-policy`). Las lecturas siguientes en el espacio usan lo que se guarde aquí.
 */
@Component({
  selector: 'tp-spaces',
  imports: [
    FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatMenuModule, MatSelectModule, TranslatePipe,
    EmptyState, KpiCard, PageHeader, Pagination, Skeleton, StatusBadge,
  ],
  templateUrl: './spaces.html',
  styleUrls: ['../facility-page.scss'],
})
export class SpacesPage implements OnInit {
  private readonly catalog = inject(SpaceCatalog);
  private readonly management = inject(SpaceManagement);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly types = SPACE_TYPES;
  protected readonly policies = ACCESS_POLICIES;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly busyId = signal<string | null>(null);

  protected readonly spaces = this.catalog.spaces;
  protected readonly type = signal<string>('ALL');
  protected readonly policy = signal<string>('ALL');
  protected readonly search = signal('');
  protected readonly page = signal(0);

  protected readonly counts = computed(() => {
    const list = this.spaces();
    return {
      total: list.length,
      maintenance: list.filter((s) => s.status === 'MAINTENANCE').length,
      occupied: list.filter((s) => s.status === 'OCCUPIED').length,
      reservable: list.filter((s) => s.requiresReservation()).length,
    };
  });
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.spaces().filter((s) => {
      if (this.type() !== 'ALL' && s.type !== this.type()) return false;
      if (this.policy() !== 'ALL' && s.accessPolicy !== this.policy()) return false;
      return !term || [s.code, s.name, s.building].some((v) => v.toLowerCase().includes(term));
    });
  });
  protected readonly visible = computed(() => this.filtered().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE));
  protected readonly hasFilters = computed(() => this.type() !== 'ALL' || this.policy() !== 'ALL' || !!this.search().trim());

  constructor() {
    effect(() => {
      this.type();
      this.policy();
      this.search();
      this.page.set(0);
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.catalog.load());
    } catch {
      this.failed.set(true);
      this.toast.errorWithRetry('common.loadError', () => void this.load());
    } finally {
      this.loading.set(false);
    }
  }

  protected clearFilters(): void {
    this.type.set('ALL');
    this.policy.set('ALL');
    this.search.set('');
  }

  protected async create(): Promise<void> {
    const created = await firstValueFrom(
      this.dialogs.open<SpaceDialog, SpaceDialogData, Space>(SpaceDialog, { mode: 'create' }, { width: '640px' }),
    );
    if (created) this.toast.success('spaces.create.done', { code: created.code });
  }

  protected async editPolicy(space: Space): Promise<void> {
    const updated = await firstValueFrom(
      this.dialogs.open<SpaceDialog, SpaceDialogData, Space>(SpaceDialog, { mode: 'policy', space }, { width: '560px' }),
    );
    if (updated) this.toast.success('spaces.policy.done', { code: updated.code });
  }

  /** Poner en mantenimiento (las lecturas siguientes se deniegan) o volver a habilitar. */
  protected async toggleMaintenance(space: Space): Promise<void> {
    const target = space.isInMaintenance() ? 'AVAILABLE' : 'MAINTENANCE';
    const confirmed = await firstValueFrom(
      this.dialogs.confirm({
        title: `spaces.maintenance.${target}.title`,
        message: `spaces.maintenance.${target}.message`,
        params: { code: space.code, name: space.name },
        confirmLabel: `spaces.maintenance.${target}.confirm`,
        destructive: target === 'MAINTENANCE',
        icon: target === 'MAINTENANCE' ? 'build' : 'task_alt',
      }),
    );
    if (!confirmed) return;
    this.busyId.set(space.id);
    const result = await this.management.setStatus(space.id, target);
    this.busyId.set(null);
    if (result.ok) this.toast.success(`spaces.maintenance.${target}.done`, { code: space.code });
    else this.toast.error(errorMessageKey(result.problem));
  }
}
