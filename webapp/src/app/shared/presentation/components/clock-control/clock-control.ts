import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { DEMO_CLOCK_START, SimulatedClock } from '../../../application/simulated-clock.service';
import { addMinutes, minutesBetween, normalizeLocalDateTime, toInputValue } from '../../../domain/date-time';
import { errorMessageKey } from '../../../infrastructure/api-error';
import { ToastService } from '../../services/toast.service';

/** A partir de este salto se advierte que los lectores quedarán OFFLINE hasta su siguiente heartbeat. */
const BIG_JUMP_MINUTES = 5;

/**
 * Control del reloj del campus para el administrador (`PUT /simulation/clock`): fecha y hora exactas,
 * avances rápidos y volver al inicio de la demo.
 */
@Component({
  selector: 'tp-clock-control',
  imports: [FormsModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    <div class="panel" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
      <h3>{{ 'clock.title' | translate }}</h3>

      @if (!clock.simulated() && clock.ready()) {
        <p class="note">{{ 'clock.realTime' | translate }}</p>
      } @else {
        <label class="field">
          <span>{{ 'clock.setTo' | translate }}</span>
          <input type="datetime-local" step="60" [ngModel]="draft()" (ngModelChange)="draft.set($event)" />
        </label>

        <div class="quick">
          @for (m of steps; track m) {
            <button mat-stroked-button type="button" [disabled]="busy()" (click)="move(advanceBy(m))">+{{ m < 60 ? m + ' min' : m / 60 + ' h' }}</button>
          }
          <button mat-stroked-button type="button" [disabled]="busy()" (click)="move(demoStart)">
            <mat-icon>restart_alt</mat-icon>{{ 'clock.demoStart' | translate }}
          </button>
        </div>

        <p class="warn" role="note">
          <mat-icon>wifi_off</mat-icon>
          <span>{{ 'clock.offlineWarning' | translate }}</span>
        </p>

        <div class="actions">
          <button mat-flat-button type="button" [disabled]="busy() || !draft()" (click)="move(draft())">
            @if (busy()) {
              <mat-spinner diameter="16" />
            } @else {
              {{ 'clock.apply' | translate }}
            }
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .panel { display: flex; flex-direction: column; gap: 12px; padding: 16px; width: 320px; max-width: calc(100vw - 48px); cursor: default; }
    h3 { margin: 0; font-size: 15px; }
    .field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 500; color: var(--tp-muted); }
    .field input { height: 40px; padding: 0 12px; border: 1px solid var(--tp-border); border-radius: 8px; font: 500 14px var(--tp-font-ui); color: var(--tp-text); }
    .quick { display: flex; flex-wrap: wrap; gap: 8px; }
    .quick button { min-width: 0; padding: 0 12px; }
    .warn { display: flex; gap: 8px; align-items: flex-start; margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--tp-warning-bg);
      color: var(--tp-warning-text); font-size: 12px; line-height: 1.4; }
    .warn mat-icon { font-size: 18px; width: 18px; height: 18px; flex: none; }
    .note { margin: 0; font-size: 13px; color: var(--tp-muted); }
    .actions { display: flex; justify-content: flex-end; }
    .actions mat-spinner { margin: 0 auto; --mat-progress-spinner-active-indicator-color: #ffffff; }
  `,
})
export class ClockControl {
  protected readonly clock = inject(SimulatedClock);
  private readonly toast = inject(ToastService);

  protected readonly steps = [5, 15, 60] as const;
  protected readonly demoStart = DEMO_CLOCK_START;
  protected readonly busy = signal(false);
  protected readonly draft = signal(toInputValue(this.clock.now()));
  private readonly now = computed(() => this.clock.now());

  protected advanceBy(minutes: number): string {
    return addMinutes(this.now(), minutes);
  }

  protected async move(value: string): Promise<void> {
    if (!value || this.busy()) return;
    const target = normalizeLocalDateTime(value);
    const jump = this.now() ? Math.abs(minutesBetween(this.now(), target)) : 0;
    this.busy.set(true);
    const problem = await this.clock.moveTo(target);
    this.busy.set(false);
    if (problem) {
      this.toast.error(problem.status === 409 ? 'clock.notSimulated' : errorMessageKey(problem));
      return;
    }
    this.draft.set(toInputValue(this.clock.now()));
    this.toast.success(jump > BIG_JUMP_MINUTES ? 'clock.movedBigJump' : 'clock.moved', { time: target.replace('T', ' ').slice(0, 16) });
  }
}
