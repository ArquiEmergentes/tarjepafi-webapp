import { Component, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../shared/application/language.service';
import { LocalDateTime, toDisplayDate } from '../../../../shared/domain/date-time';
import { EmptyState } from '../../../../shared/presentation/components/empty-state/empty-state';
import { StatusBadge } from '../../../../shared/presentation/components/status-badge/status-badge';
import { CardTapEvent } from '../../../domain/model/card-tap-event.entity';

/**
 * Tabla de lecturas en vivo: las de Wokwi (`source: READER`) se ven igual que las del simulador, y las que el
 * lector guardó sin conexión (`buffered`) llevan la etiqueta "Guardada sin conexión" junto a su hora original.
 */
@Component({
  selector: 'tp-live-taps',
  imports: [DatePipe, MatIconModule, MatTooltipModule, TranslatePipe, EmptyState, StatusBadge],
  template: `
    <header class="table-head">
      <h3><span class="live-dot" aria-hidden="true"></span>{{ 'simulator.history.title' | translate }}</h3>
      <p class="tp-muted">{{ 'simulator.history.subtitle' | translate }}</p>
    </header>
    @if (events().length === 0) {
      <tp-empty-state icon="contactless" [title]="'simulator.history.emptyTitle' | translate" [message]="'simulator.history.emptyMessage' | translate" />
    } @else {
      <div class="tp-table-wrap">
        <table class="tp-table">
          <thead>
            <tr>
              <th>{{ 'simulator.history.time' | translate }}</th>
              <th>{{ 'simulator.tap.reader' | translate }}</th>
              <th>{{ 'simulator.history.card' | translate }}</th>
              <th>{{ 'simulator.history.source' | translate }}</th>
              <th>{{ 'simulator.history.outcome' | translate }}</th>
              <th>{{ 'simulator.history.message' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (e of events(); track e.id) {
              <tr>
                <td class="nowrap">
                  {{ date(e.tappedAt) | date: 'EEE d · HH:mm:ss' : 'UTC' : lang.locale() }}
                  @if (e.buffered) {
                    <small class="buffered" [matTooltip]="'simulator.history.bufferedHint' | translate">
                      <mat-icon>cloud_off</mat-icon>{{ 'simulator.history.buffered' | translate }}
                    </small>
                  }
                </td>
                <td><span class="stack"><strong>{{ e.readerId }}</strong><small>{{ readerName()(e.readerId) }}</small></span></td>
                <td>
                  <span class="stack">
                    <strong>{{ holderName()(e.cardUid) ?? ('simulator.history.unknownHolder' | translate) }}</strong>
                    <small class="uid">{{ e.cardUid }}</small>
                  </span>
                </td>
                <td>
                  <span class="source" [class.source--reader]="e.source === 'READER'">
                    <mat-icon>{{ e.source === 'READER' ? 'memory' : 'touch_app' }}</mat-icon>{{ 'simulator.sources.' + e.source | translate }}
                  </span>
                </td>
                <td><tp-status-badge kind="outcome" [status]="e.outcome" /></td>
                <td class="message">{{ e.isPending() ? ('simulator.screen.pending' | translate) : e.displayMessage }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .table-head { padding: 24px 24px 16px; }
    .table-head h3 { display: flex; align-items: center; }
    .table-head p { margin: 2px 0 0; font-size: 12px; }
    .stack { display: flex; flex-direction: column; line-height: 1.3; }
    .stack small { color: var(--tp-muted); font-size: 12px; }
    .uid { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; }
    .message { max-width: 360px; font-size: 13px; }
    .nowrap { white-space: nowrap; text-transform: capitalize; }
    .buffered, .source { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; }
    .buffered mat-icon, .source mat-icon { font-size: 14px; width: 14px; height: 14px; }
    .buffered { margin-left: 6px; padding: 2px 8px; border-radius: 999px; background: var(--tp-warning-bg); color: var(--tp-warning-text); text-transform: none; }
    .source { color: var(--tp-muted); }
    .source--reader { color: var(--tp-cyan-text); }
    .live-dot { display: inline-block; width: 8px; height: 8px; margin-right: 8px; border-radius: 50%; background: #16a34a; animation: pulse 1.6s ease-in-out infinite; }
    @keyframes pulse { 50% { opacity: 0.3; } }
    @media (prefers-reduced-motion: reduce) { .live-dot { animation: none; } }
  `,
})
export class LiveTaps {
  readonly events = input.required<readonly CardTapEvent[]>();
  /** Nombre del lector por id (para la segunda línea). */
  readonly readerName = input<(id: string) => string>((id) => id);
  /** Titular por UID, si se conoce. */
  readonly holderName = input<(uid: string) => string | null>(() => null);

  protected readonly lang = inject(LanguageService);

  protected date(value: LocalDateTime): Date | null {
    return toDisplayDate(value);
  }
}
