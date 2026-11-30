import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessionPort, SessionUser } from '../../shared/application/session.port';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { User, UserProps } from '../domain/model/user.entity';
import { AuthApi } from '../infrastructure/auth-api';

export type SignInResult = { ok: true; user: User } | { ok: false; problem: ApiProblem };

const STORAGE_KEY = 'tp.session';

interface StoredSession {
  token: string;
  user: UserProps;
}

/**
 * Sesión del usuario autenticado. El backend valida correo, credenciales y estado de la cuenta; aquí solo se
 * guardan `token` y `user` (nunca la contraseña), en `localStorage` con "Recordarme" o en `sessionStorage` sin él.
 * Implementa el puerto que usan el layout y el interceptor HTTP.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore implements SessionPort {
  private readonly api = inject(AuthApi);
  private readonly current = signal<User | null>(null);
  private accessToken: string | null = null;

  readonly currentUser = this.current.asReadonly();
  readonly isAuthenticated = computed(() => this.current() !== null);
  readonly user = computed<SessionUser | null>(() => {
    const u = this.current();
    return u ? { id: u.id, fullName: u.fullName, email: u.email, role: u.role, cardHolderId: u.cardHolderId } : null;
  });

  token(): string | null {
    return this.accessToken;
  }

  /** `POST /auth/sign-in`. Los errores llegan como `ApiProblem` con su `code`. */
  async signIn(email: string, password: string, remember: boolean): Promise<SignInResult> {
    try {
      const { token, user } = await firstValueFrom(this.api.signIn(email.trim(), password));
      this.start(token, user);
      this.persist({ token, user: user.toProps() }, remember);
      return { ok: true, user };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  /** Cerrar sesión: la API no tiene logout, basta con borrar el token. */
  signOut(): void {
    this.current.set(null);
    this.accessToken = null;
    for (const storage of this.storages()) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // nada que limpiar
      }
    }
  }

  /**
   * Restaura la sesión guardada sin bloquear el arranque y la revalida con `GET /auth/me`. Si el token ya no
   * sirve, la API responde 401 y el interceptor cierra la sesión.
   */
  restore(): void {
    for (const storage of this.storages()) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) continue;
        const saved = JSON.parse(raw) as StoredSession;
        if (!saved.token || !saved.user) continue;
        this.start(saved.token, new User(saved.user));
        this.revalidate(storage);
        return;
      } catch {
        // sesión corrupta o almacenamiento bloqueado: se ignora
      }
    }
  }

  private revalidate(storage: Storage): void {
    this.api.me().subscribe({
      next: (fresh) => {
        if (!this.accessToken) return;
        this.current.set(fresh);
        try {
          storage.setItem(STORAGE_KEY, JSON.stringify({ token: this.accessToken, user: fresh.toProps() } satisfies StoredSession));
        } catch {
          // se mantiene la copia anterior
        }
      },
      error: () => {
        // 401: el interceptor ya cerró la sesión. Sin red: se mantiene la sesión local y las vistas muestran su error.
      },
    });
  }

  private start(token: string, user: User): void {
    this.accessToken = token;
    this.current.set(user);
  }

  private persist(session: StoredSession, remember: boolean): void {
    try {
      (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // la sesión vive solo en memoria
    }
  }

  private storages(): Storage[] {
    try {
      return [sessionStorage, localStorage];
    } catch {
      return [];
    }
  }
}
