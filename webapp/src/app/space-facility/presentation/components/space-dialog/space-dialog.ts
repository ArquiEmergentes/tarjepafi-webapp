import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ApiProblem, errorMessageKey } from '../../../../shared/infrastructure/api-error';
import { FieldError } from '../../../../shared/presentation/components/field-error/field-error';
import { FacilityResult, SpaceManagement } from '../../../application/space-management.service';
import { ACCESS_POLICIES, AccessPolicy, HOLDER_ROLES, HolderRole, SPACE_TYPES, Space, SpaceType } from '../../../domain/model/space.entity';

export interface SpaceDialogData {
  /** `create`: registrar un espacio; `policy`: cambiar la política de acceso de `space`. */
  mode: 'create' | 'policy';
  space?: Space;
}

type Field = 'code' | 'name' | 'type' | 'building' | 'floor' | 'capacity' | 'accessPolicy' | 'allowedRoles';

/** Código de error de la API → campo del formulario. */
const CODE_FIELD: Record<string, Field> = {
  SPACE_CODE_EXISTS: 'code',
  INVALID_SPACE_TYPE: 'type',
  INVALID_CAPACITY: 'capacity',
  INVALID_ACCESS_POLICY: 'accessPolicy',
  INVALID_ROLE: 'allowedRoles',
};

/**
 * Registrar un espacio (`POST /spaces`) o cambiar su política de acceso y roles (`PATCH /spaces/{id}/access-policy`).
 * Las validaciones las hace el backend; sus errores se muestran bajo el campo que corresponde.
 */
@Component({
  selector: 'tp-space-dialog',
  imports: [
    FormsModule, MatDialogModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, MatSelectModule, TranslatePipe, FieldError,
  ],
  template: `
    <div class="head">
      <span class="icon"><mat-icon>{{ creating ? 'add_location_alt' : 'policy' }}</mat-icon></span>
      <div>
        <h2 mat-dialog-title>{{ (creating ? 'spaces.create.title' : 'spaces.policy.title') | translate }}</h2>
        <p>{{ creating ? ('spaces.create.subtitle' | translate) : data.space?.code + ' · ' + data.space?.name }}</p>
      </div>
    </div>
    <mat-dialog-content>
      @if (banner(); as key) {
        <p class="banner" role="alert"><mat-icon>error</mat-icon>{{ key | translate }}</p>
      }
      @if (creating) {
        <div class="grid">
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.code' | translate }}</mat-label>
              <input matInput [ngModel]="code()" (ngModelChange)="code.set($event)" placeholder="LAB-C301" autocomplete="off" /></mat-form-field>
            <tp-field-error [message]="error('code')" />
          </div>
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.name' | translate }}</mat-label>
              <input matInput [ngModel]="name()" (ngModelChange)="name.set($event)" /></mat-form-field>
            <tp-field-error [message]="error('name')" />
          </div>
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.type' | translate }}</mat-label>
              <mat-select [ngModel]="type()" (ngModelChange)="type.set($event)">
                @for (t of types; track t) {
                  <mat-option [value]="t">{{ 'spaces.types.' + t | translate }}</mat-option>
                }
              </mat-select></mat-form-field>
            <tp-field-error [message]="error('type')" />
          </div>
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.building' | translate }}</mat-label>
              <input matInput [ngModel]="building()" (ngModelChange)="building.set($event)" /></mat-form-field>
            <tp-field-error [message]="error('building')" />
          </div>
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.floor' | translate }}</mat-label>
              <input matInput type="number" [ngModel]="floor()" (ngModelChange)="floor.set($event)" /></mat-form-field>
            <tp-field-error [message]="error('floor')" />
          </div>
          <div>
            <mat-form-field><mat-label>{{ 'spaces.fields.capacity' | translate }}</mat-label>
              <input matInput type="number" min="1" [ngModel]="capacity()" (ngModelChange)="capacity.set($event)" /></mat-form-field>
            <tp-field-error [message]="error('capacity')" />
          </div>
        </div>
      }
      <mat-form-field class="full"><mat-label>{{ 'spaces.fields.accessPolicy' | translate }}</mat-label>
        <mat-select [ngModel]="policy()" (ngModelChange)="policy.set($event)">
          @for (p of policies; track p) {
            <mat-option [value]="p">{{ 'spaces.policies.' + p | translate }}</mat-option>
          }
        </mat-select>
        <mat-hint>{{ (policy() ? 'spaces.policyHints.' + policy() : 'spaces.policy.choose') | translate }}</mat-hint>
      </mat-form-field>
      <tp-field-error [message]="error('accessPolicy')" />
      <p class="label">{{ 'spaces.fields.allowedRoles' | translate }}</p>
      <div class="roles">
        @for (r of roles; track r) {
          <mat-checkbox [checked]="selectedRoles().includes(r)" (change)="toggleRole(r, $event.checked)">{{ 'roles.' + r | translate }}</mat-checkbox>
        }
      </div>
      <tp-field-error [message]="error('allowedRoles')" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button mat-dialog-close type="button">{{ 'common.cancel' | translate }}</button>
      <button mat-flat-button type="button" [disabled]="busy()" (click)="submit()">
        @if (busy()) {
          <mat-spinner diameter="18" />
        }
        {{ (creating ? 'spaces.create.submit' : 'common.save') | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    :host { display: block; padding: 8px; }
    .head { display: flex; align-items: center; gap: 12px; padding: 16px 24px 0; }
    .head h2 { padding: 0; margin: 0; font-family: var(--tp-font-title); font-size: 20px; font-weight: 600; }
    .head p { margin: 2px 0 0; color: var(--tp-muted); font-size: 13px; }
    .icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--tp-brand-light); color: var(--tp-cyan-text); flex: none; }
    mat-dialog-content { padding-top: 12px; }
    /* Los campos no reservan espacio para el texto de ayuda (subscriptSizing: dynamic): la separación va en el gap. */
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 16px; }
    mat-form-field, .full { width: 100%; }
    .label { margin: 16px 0 4px; font-size: 12px; font-weight: 500; color: var(--tp-muted); }
    .roles { display: flex; gap: 16px; flex-wrap: wrap; }
    .banner { display: flex; gap: 8px; align-items: center; padding: 12px 16px; border-radius: 8px; background: var(--tp-error-bg); color: #b91c1c; font-size: 13px; font-weight: 500; margin: 8px 0; }
    mat-spinner { display: inline-block; margin-right: 8px; }
  `,
})
export class SpaceDialog {
  protected readonly data = inject<SpaceDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<SpaceDialog, Space>>(MatDialogRef);
  private readonly management = inject(SpaceManagement);
  private readonly translate = inject(TranslateService);

  protected readonly creating = this.data.mode === 'create';
  protected readonly types = SPACE_TYPES;
  protected readonly policies = ACCESS_POLICIES;
  protected readonly roles = HOLDER_ROLES;

  protected readonly code = signal('');
  protected readonly name = signal('');
  protected readonly type = signal<SpaceType | null>(null);
  protected readonly building = signal('');
  protected readonly floor = signal<number | null>(1);
  protected readonly capacity = signal<number | null>(null);
  protected readonly policy = signal<AccessPolicy | null>((this.data.space?.accessPolicy as AccessPolicy) ?? null);
  protected readonly selectedRoles = signal<HolderRole[]>([...(this.data.space?.allowedRoles ?? [])]);
  protected readonly busy = signal(false);
  protected readonly banner = signal<string | null>(null);
  private readonly fieldErrors = signal<Partial<Record<Field, string>>>({});
  /** Mensaje ya traducido para `tp-field-error`. */
  protected error(field: Field): string | null {
    const key = this.fieldErrors()[field];
    return key ? String(this.translate.instant(key)) : null;
  }

  protected toggleRole(role: HolderRole, on: boolean): void {
    this.selectedRoles.update((list) => (on ? [...new Set([...list, role])] : list.filter((r) => r !== role)));
  }

  protected async submit(): Promise<void> {
    this.busy.set(true);
    this.banner.set(null);
    this.fieldErrors.set({});
    let result: FacilityResult<Space>;
    if (this.creating) {
      result = await this.management.create({
        code: this.code(),
        name: this.name(),
        type: this.type(),
        building: this.building(),
        floor: this.floor(),
        capacity: this.capacity(),
        accessPolicy: this.policy(),
        allowedRoles: this.selectedRoles(),
      });
    } else {
      result = await this.management.setAccessPolicy(this.data.space!.id, this.policy() as AccessPolicy, this.selectedRoles());
    }
    this.busy.set(false);
    if (result.ok) this.ref.close(result.value);
    else this.showErrors(result.problem);
  }

  /** Errores con campo (por `code` o por `fields`) bajo el campo; el resto, en el aviso superior. */
  private showErrors(problem: ApiProblem): void {
    const errors: Partial<Record<Field, string>> = {};
    const field = problem.code ? CODE_FIELD[problem.code] : undefined;
    if (field) errors[field] = errorMessageKey(problem);
    if (problem.code === 'VALIDATION_FAILED') {
      for (const f of problem.fields) {
        const name = f.field as Field;
        if (['code', 'name', 'type', 'building', 'floor', 'capacity', 'accessPolicy', 'allowedRoles'].includes(name)) {
          errors[name] = 'spaces.errors.required';
        }
      }
    }
    this.fieldErrors.set(errors);
    this.banner.set(Object.keys(errors).length ? null : errorMessageKey(problem));
  }
}
