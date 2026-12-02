import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../shared/application/language.service';
import { ApiProblem, errorMessageKey, errorMessageParams } from '../../../../shared/infrastructure/api-error';
import { SESSION_EXPIRED_PARAM } from '../../../../shared/infrastructure/auth.interceptor';
import { BrandLogo } from '../../../../shared/presentation/components/brand-logo/brand-logo';
import { HOME_BY_ROLE } from '../../../../shared/presentation/layout/navigation';
import { AuthStore } from '../../../application/auth.store';

interface LoginAlert {
  icon: string;
  key: string;
  params: Record<string, unknown>;
  tone: 'error' | 'info';
}

@Component({
  selector: 'tp-login',
  imports: [
    ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatCheckboxModule,
    MatProgressSpinnerModule, TranslatePipe, BrandLogo,
  ],
  template: `
    <main class="page">
      <section class="tp-card card" aria-labelledby="login-title">
        <tp-brand-logo />
        <div class="intro">
          <h1 id="login-title">{{ 'auth.title' | translate }}</h1>
          <p class="tp-muted">{{ 'auth.subtitle' | translate }}</p>
        </div>

        @if (alert(); as a) {
          <div class="alert" [class.alert--info]="a.tone === 'info'" role="alert">
            <mat-icon>{{ a.icon }}</mat-icon>
            <span>{{ a.key | translate: a.params }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field>
            <mat-label>{{ 'auth.email' | translate }}</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="username" placeholder="usuario@upc.edu.pe" />
            @if (form.controls.email.hasError('required')) {
              <mat-error>{{ 'auth.errors.EMAIL_REQUIRED' | translate }}</mat-error>
            } @else if (form.controls.email.getError('server'); as key) {
              <mat-error>{{ key | translate }}</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>{{ 'auth.password' | translate }}</mat-label>
            <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
            <button
              mat-icon-button
              matSuffix
              type="button"
              (click)="showPassword.set(!showPassword())"
              [attr.aria-label]="(showPassword() ? 'auth.hidePassword' : 'auth.showPassword') | translate"
            >
              <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (form.controls.password.hasError('required')) {
              <mat-error>{{ 'auth.errors.PASSWORD_REQUIRED' | translate }}</mat-error>
            }
          </mat-form-field>

          <mat-checkbox formControlName="remember">{{ 'auth.remember' | translate }}</mat-checkbox>

          <button mat-flat-button type="submit" class="submit" [disabled]="loading()">
            @if (loading()) {
              <mat-spinner diameter="18" />
            } @else {
              {{ 'auth.submit' | translate }}
            }
          </button>
        </form>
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
    .card { width: 100%; max-width: 440px; padding: 40px; display: flex; flex-direction: column; gap: 24px; }
    .intro { display: flex; flex-direction: column; gap: 4px; }
    .intro p { margin: 0; }
    form { display: flex; flex-direction: column; gap: 8px; }
    mat-form-field { width: 100%; }
    .submit { width: 100%; margin-top: 16px; }
    .submit mat-spinner { margin: 0 auto; --mat-progress-spinner-active-indicator-color: #ffffff; }
    .alert { display: flex; gap: 8px; align-items: flex-start; padding: 12px 16px; border-radius: 8px; background: var(--tp-error-bg);
      border: 1px solid #fecaca; color: #991b1b; font-size: 14px; font-weight: 500; }
    .alert mat-icon { color: var(--tp-error); flex: none; }
    .alert--info { background: var(--tp-info-bg); border-color: #bfdbfe; color: #1e40af; }
    .alert--info mat-icon { color: var(--tp-info); }
    footer { display: flex; gap: 16px; font-size: 12px; color: var(--tp-muted); }
    .lang { display: inline-flex; gap: 4px; align-items: center; }
    .lang button { border: 0; background: none; cursor: pointer; font: 500 12px var(--tp-font-ui); color: var(--tp-muted); padding: 0; }
    .lang button.on { color: var(--tp-text); font-weight: 700; }
    @media (max-width: 480px) { .card { padding: 24px; } }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly lang = inject(LanguageService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', Validators.required],
    password: ['', Validators.required],
    remember: [true],
  });
  protected readonly showPassword = signal(false);
  protected readonly loading = signal(false);
  protected readonly alert = signal<LoginAlert | null>(
    this.route.snapshot.queryParamMap.has(SESSION_EXPIRED_PARAM)
      ? { icon: 'schedule', key: 'auth.sessionExpired', params: {}, tone: 'info' }
      : null,
  );

  constructor() {
    this.form.valueChanges.subscribe(() => {
      if (this.alert()?.tone === 'error') this.alert.set(null);
    });
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading()) return;

    const { email, password, remember } = this.form.getRawValue();
    this.loading.set(true);
    const result = await this.auth.signIn(email, password, remember);
    this.loading.set(false);

    if (!result.ok) {
      this.showError(result.problem);
      return;
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const home = HOME_BY_ROLE[result.user.role];
    const safeReturn = returnUrl && returnUrl.startsWith('/') && returnUrl !== '/' && !returnUrl.startsWith('/login');
    await this.router.navigateByUrl(safeReturn ? returnUrl : home);
  }

  /**
   * Errores de `POST /auth/sign-in` (los decide el backend): el correo no institucional va en el campo;
   * credenciales, cuenta deshabilitada, demasiados intentos y fallos de red, en la alerta.
   */
  private showError(problem: ApiProblem): void {
    if (problem.code === 'INVALID_EMAIL') {
      this.form.controls.email.setErrors({ server: 'errors.INVALID_EMAIL' });
      return;
    }
    if (problem.code === 'VALIDATION_FAILED' && problem.fields.length) {
      for (const f of problem.fields) {
        if (f.field === 'email') this.form.controls.email.setErrors({ server: 'auth.errors.EMAIL_REQUIRED' });
        if (f.field === 'password') this.form.controls.password.setErrors({ required: true });
      }
      return;
    }
    this.alert.set({
      icon: problem.kind !== 'http' ? 'cloud_off' : problem.code === 'TOO_MANY_ATTEMPTS' ? 'lock_clock' : 'error',
      key: errorMessageKey(problem),
      params: errorMessageParams(problem),
      tone: 'error',
    });
  }
}
