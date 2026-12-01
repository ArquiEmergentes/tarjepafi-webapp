import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CredentialsStore } from '../../../../credentials/application/credentials.store';
import { CardHolder } from '../../../../credentials/domain/model/card-holder.entity';
import { errorMessageKey } from '../../../../shared/infrastructure/api-error';
import { ReservationsService } from '../../../application/space-management.service';
import { Reservation } from '../../../domain/model/reservation.entity';
import { Space } from '../../../domain/model/space.entity';

export interface ReservationDialogData {
  spaces: Space[];
  spaceId: string | null;
  /** Valor inicial de inicio y fin para el `datetime-local` (hora del campus). */
  start: string;
  end: string;
}

/**
 * Nueva reserva: el administrador reserva un horario para un titular (`POST /spaces/{id}/reservations`).
 * El backend valida el horario, la política del espacio, el rol y la tarjeta activa del titular, y los cruces.
 */
@Component({
  selector: 'tp-reservation-dialog',
  imports: [
    FormsModule, MatDialogModule, MatAutocompleteModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, MatSelectModule, TranslatePipe,
  ],
  template: `
    <div class="head">
      <span class="icon"><mat-icon>event_available</mat-icon></span>
      <div>
        <h2 mat-dialog-title>{{ 'reservations.create.title' | translate }}</h2>
        <p>{{ 'reservations.create.subtitle' | translate }}</p>
      </div>
    </div>
    <mat-dialog-content>
      @if (banner(); as key) {
        <p class="banner" role="alert"><mat-icon>error</mat-icon>{{ key | translate }}</p>
      }
      <mat-form-field class="full">
        <mat-label>{{ 'reservations.fields.holder' | translate }}</mat-label>
        <mat-icon matPrefix>person_search</mat-icon>
        <input matInput [ngModel]="query()" (ngModelChange)="onQuery($event)" [matAutocomplete]="auto"
          [placeholder]="'reservations.create.holderPlaceholder' | translate" autocomplete="off" />
        <mat-autocomplete #auto="matAutocomplete" (optionSelected)="pick($event.option.value)">
          @for (h of options(); track h.id) {
            <mat-option [value]="h">
              <span class="opt"><strong>{{ h.fullName }}</strong><small>{{ h.code }} · {{ 'roles.' + h.role | translate }}</small></span>
            </mat-option>
          }
        </mat-autocomplete>
        @if (searching()) {
          <mat-spinner matSuffix diameter="18" />
        }
        @if (holder(); as h) {
          <mat-hint class="picked"><mat-icon>check_circle</mat-icon>{{ 'roles.' + h.role | translate }} · {{ h.code }}</mat-hint>
        }
      </mat-form-field>
      <mat-form-field class="full">
        <mat-label>{{ 'reservations.fields.space' | translate }}</mat-label>
        <mat-select [ngModel]="spaceId()" (ngModelChange)="spaceId.set($event)">
          @for (s of reservableSpaces(); track s.id) {
            <mat-option [value]="s.id">{{ s.code }} · {{ s.name }}</mat-option>
          }
        </mat-select>
        @if (selectedSpace(); as s) {
          <mat-hint>{{ 'reservations.create.allowedRoles' | translate }}: {{ rolesOf(s) }}</mat-hint>
        } @else {
          <mat-hint>{{ 'reservations.create.onlyReservable' | translate }}</mat-hint>
        }
      </mat-form-field>
      <div class="slot">
        <mat-form-field>
          <mat-label>{{ 'reservations.fields.start' | translate }}</mat-label>
          <input matInput type="datetime-local" step="60" [ngModel]="start()" (ngModelChange)="start.set($event)" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>{{ 'reservations.fields.end' | translate }}</mat-label>
          <input matInput type="datetime-local" step="60" [ngModel]="end()" (ngModelChange)="end.set($event)" />
        </mat-form-field>
      </div>
      <p class="hint"><mat-icon>schedule</mat-icon>{{ 'reservations.rule' | translate }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button mat-dialog-close type="button">{{ 'common.cancel' | translate }}</button>
      <button mat-flat-button type="button" [disabled]="busy() || !holder() || !spaceId()" (click)="submit()">
        @if (busy()) {
          <mat-spinner diameter="18" />
        }
        {{ 'reservations.create.submit' | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    :host { display: block; padding: 8px; }
    .head { display: flex; align-items: center; gap: 12px; padding: 16px 24px 0; }
    .head h2 { padding: 0; margin: 0; font-family: var(--tp-font-title); font-size: 20px; font-weight: 600; }
    .head p { margin: 2px 0 0; color: var(--tp-muted); font-size: 13px; }
    .icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--tp-brand-light); color: var(--tp-cyan-text); flex: none; }
    mat-dialog-content { display: flex; flex-direction: column; gap: 16px; padding-top: 12px; }
    .full { width: 100%; }
    .slot { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .slot mat-form-field { width: 100%; }
    .opt { display: flex; flex-direction: column; line-height: 1.3; }
    .opt small { color: var(--tp-muted); font-size: 12px; }
    .picked { display: inline-flex; align-items: center; gap: 4px; color: var(--tp-success); }
    .picked mat-icon, .hint mat-icon { font-size: 18px; width: 18px; height: 18px; flex: none; }
    .hint { display: flex; gap: 8px; align-items: flex-start; margin: 0; font-size: 12px; color: var(--tp-muted); line-height: 1.4; }
    .banner { display: flex; gap: 8px; align-items: center; padding: 12px 16px; border-radius: 8px; background: var(--tp-error-bg); color: #b91c1c; font-size: 13px; font-weight: 500; margin: 0; }
    mat-spinner { display: inline-block; margin-right: 8px; }
    @media (max-width: 560px) { .slot { grid-template-columns: 1fr; } }
  `,
})
export class ReservationDialog {
  protected readonly data = inject<ReservationDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ReservationDialog, Reservation>>(MatDialogRef);
  private readonly reservations = inject(ReservationsService);
  private readonly credentials = inject(CredentialsStore);
  private readonly translate = inject(TranslateService);

  protected readonly query = signal('');
  protected readonly options = signal<CardHolder[]>([]);
  protected readonly searching = signal(false);
  protected readonly holder = signal<CardHolder | null>(null);
  protected readonly spaceId = signal<string | null>(this.data.spaceId);
  protected readonly start = signal(this.data.start);
  protected readonly end = signal(this.data.end);
  protected readonly busy = signal(false);
  protected readonly banner = signal<string | null>(null);

  /**
   * Solo los espacios con política "Requiere reserva": el backend rechaza los demás (`SPACE_NOT_RESERVABLE`).
   * Qué roles admite cada uno lo dice la API (`allowedRoles`) y lo valida el backend al reservar.
   */
  protected readonly reservableSpaces = computed(() =>
    this.data.spaces.filter((s) => s.requiresReservation()).sort((a, b) => a.code.localeCompare(b.code)),
  );
  protected readonly selectedSpace = computed(() => this.reservableSpaces().find((s) => s.id === this.spaceId()) ?? null);

  protected rolesOf(space: Space): string {
    return space.allowedRoles.map((r) => this.translate.instant(`roles.${r}`)).join(', ') || '—';
  }

  constructor() {
    toObservable(this.query)
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(async (q) => {
          if (q.trim().length < 2) return [];
          this.searching.set(true);
          try {
            return await this.credentials.searchHolders(q);
          } catch {
            return [];
          } finally {
            this.searching.set(false);
          }
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((list) => this.options.set(list.slice(0, 20)));
  }

  protected onQuery(value: string | CardHolder): void {
    if (typeof value !== 'string') return;
    this.query.set(value);
    this.holder.set(null);
  }

  protected pick(holder: CardHolder): void {
    this.holder.set(holder);
    this.query.set(`${holder.fullName} · ${holder.code}`);
  }

  protected async submit(): Promise<void> {
    const holder = this.holder();
    const spaceId = this.spaceId();
    if (!holder || !spaceId) return;
    this.busy.set(true);
    this.banner.set(null);
    const result = await this.reservations.reserve(spaceId, holder.id, this.start(), this.end());
    this.busy.set(false);
    if (result.ok) this.ref.close(result.value);
    else this.banner.set(errorMessageKey(result.problem));
  }
}
