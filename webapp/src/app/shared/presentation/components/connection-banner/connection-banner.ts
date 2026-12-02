import { Component, DOCUMENT, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { ServerConnection } from '../../../application/server-connection.service';

/**
 * Aviso global del arranque en frío del backend de Azure (puede tardar hasta un minuto en responder la
 * primera vez): "Conectando con el servidor…" mientras espera y, si no responde, la opción de reintentar.
 */
@Component({
  selector: 'tp-connection-banner',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslatePipe],
  template: `
    @if (connection.connecting()) {
      <div class="banner" role="status" aria-live="polite">
        <mat-spinner diameter="20" />
        <div class="text">
          <strong>{{ 'connection.connecting' | translate }}</strong>
          <span>{{ 'connection.coldStart' | translate }}</span>
        </div>
      </div>
    } @else if (connection.unreachable()) {
      <div class="banner banner--error" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <div class="text">
          <strong>{{ 'connection.unreachable' | translate }}</strong>
          <span>{{ 'connection.unreachableHint' | translate }}</span>
        </div>
        <div class="actions">
          <button mat-button type="button" (click)="connection.dismiss()">{{ 'common.close' | translate }}</button>
          <button mat-flat-button type="button" (click)="retry()"><mat-icon>refresh</mat-icon>{{ 'common.retry' | translate }}</button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 1000; width: min(560px, calc(100vw - 32px)); }
    .banner { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; background: var(--tp-white);
      border: 1px solid var(--tp-border); box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); font-size: 14px; }
    .banner--error { border-color: #fecaca; background: var(--tp-error-bg); color: #991b1b; }
    .banner--error mat-icon { color: var(--tp-error); flex: none; }
    .text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
    .text span { font-size: 13px; color: var(--tp-muted); }
    .banner--error .text span { color: #991b1b; }
    .actions { display: flex; gap: 8px; flex: none; }
    mat-spinner { flex: none; }
    @media (max-width: 560px) { .banner { flex-wrap: wrap; } .actions { width: 100%; justify-content: flex-end; } }
  `,
})
export class ConnectionBanner {
  protected readonly connection = inject(ServerConnection);
  private readonly document = inject(DOCUMENT);

  /** Recarga la pantalla actual: cada vista vuelve a pedir sus datos. */
  protected retry(): void {
    this.connection.dismiss();
    this.document.defaultView?.location.reload();
  }
}
