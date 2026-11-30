import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../shared/application/language.service';
import { BrandLogo } from '../../../../shared/presentation/components/brand-logo/brand-logo';
import { AuthStore } from '../../../application/auth.store';

/**
 * Estudiantes y trabajadores no tienen vistas en la web (el backend no tiene rutas para ellos):
 * solo se les informa que su credencial funciona en los lectores del campus.
 */
@Component({
  selector: 'tp-portal-info',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, BrandLogo],
  template: `
    <main class="page">
      <section class="tp-card card" aria-labelledby="portal-title">
        <tp-brand-logo />
        <span class="icon" aria-hidden="true"><mat-icon>contactless</mat-icon></span>
        <div class="text">
          <h1 id="portal-title">{{ 'portalInfo.greeting' | translate: { name: firstName() } }}</h1>
          <p>{{ 'portalInfo.message' | translate }}</p>
        </div>
        <button mat-flat-button type="button" (click)="signOut()">
          <mat-icon>logout</mat-icon>{{ 'auth.signOut' | translate }}
        </button>
      </section>

      <footer>
        <span>© 2026 PafiSolutions</span>
        <span class="lang">
          @for (l of lang.available; track l; let last = $last) {
            <button type="button" [class.on]="lang.language() === l" (click)="lang.use(l)">{{ l.toUpperCase() }}</button>
            @if (!last) {
              <span aria-hidden="true">·</span>
            }
          }
        </span>
      </footer>
    </main>
  `,
  styles: `
    .page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; padding: 24px 16px; background: var(--tp-bg); }
    .card { width: 100%; max-width: 480px; padding: 40px; display: flex; flex-direction: column; align-items: center; gap: 24px; text-align: center; }
    .icon { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: var(--tp-brand-light); color: var(--tp-cyan-text); }
    .icon mat-icon { font-size: 32px; width: 32px; height: 32px; }
    .text { display: flex; flex-direction: column; gap: 8px; }
    .text h1 { margin: 0; }
    .text p { margin: 0; color: var(--tp-muted); line-height: 1.5; }
    footer { display: flex; gap: 16px; font-size: 12px; color: var(--tp-muted); }
    .lang { display: inline-flex; gap: 4px; align-items: center; }
    .lang button { border: 0; background: none; cursor: pointer; font: 500 12px var(--tp-font-ui); color: var(--tp-muted); padding: 0; }
    .lang button.on { color: var(--tp-text); font-weight: 700; }
    @media (max-width: 480px) { .card { padding: 24px; } }
  `,
})
export class PortalInfoPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly lang = inject(LanguageService);

  protected readonly firstName = computed(() => this.auth.currentUser()?.fullName.split(' ')[0] ?? '');

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/login');
  }
}
