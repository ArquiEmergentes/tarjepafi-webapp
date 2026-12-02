import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { toDisplayDate } from '../../../../shared/domain/date-time';
import { CardTapEvent } from '../../../domain/model/card-tap-event.entity';
import { Reader } from '../../../domain/model/reader.entity';

const TONE_ICONS: Record<string, string> = { pending: 'hourglass_top', success: 'check_circle', info: 'info', error: 'cancel' };

/** Pantalla del lector: muestra el `displayMessage` de la última lectura con el color de su `tone`. */
@Component({
  selector: 'tp-reader-screen',
  imports: [DatePipe, MatIconModule, TranslatePipe],
  template: `
    <article class="device">
      <header>
        <span class="led" [class.led--on]="reader()?.isInService()"></span>
        <span>{{ reader()?.id }} · {{ reader()?.name }}</span>
      </header>
      @if (event(); as e) {
        <div class="screen" [class]="'screen screen--' + e.displayTone()" aria-live="polite">
          <mat-icon class="screen-icon">{{ icon(e) }}</mat-icon>
          <p class="screen-message">{{ e.isPending() ? ('simulator.screen.pending' | translate) : e.displayMessage }}</p>
          @if (holderName(); as name) {
            <p class="screen-holder">{{ name }}</p>
          }
          <p class="screen-time">
            {{ date(e.tappedAt) | date: 'HH:mm:ss' : 'UTC' }} · {{ e.cardUid }} · {{ 'simulator.sources.' + e.source | translate }}
          </p>
          @if (e.buffered) {
            <p class="screen-note">{{ 'simulator.history.buffered' | translate }}</p>
          }
        </div>
      } @else {
        <div class="screen screen--idle" aria-live="polite">
          <mat-icon class="screen-icon">contactless</mat-icon>
          <p class="screen-message">{{ 'simulator.screen.idle' | translate }}</p>
        </div>
      }
      <footer>TarjePAFI · {{ 'header.campus' | translate }}</footer>
    </article>
  `,
  styleUrl: './reader-screen.scss',
})
export class ReaderScreen {
  readonly reader = input<Reader | undefined>();
  readonly event = input<CardTapEvent | null>(null);
  readonly holderName = input<string | null>(null);

  protected icon(e: CardTapEvent): string {
    return TONE_ICONS[e.displayTone()] ?? 'info';
  }

  protected date(value: string) {
    return toDisplayDate(value);
  }
}
