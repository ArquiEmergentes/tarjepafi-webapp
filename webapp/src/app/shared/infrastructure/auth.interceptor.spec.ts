import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SESSION_PORT, SessionPort, SessionUser } from '../application/session.port';
import { ServerConnection } from '../application/server-connection.service';
import { SESSION_EXPIRED_PARAM, authInterceptor } from './auth.interceptor';

const API = environment.apiBaseUrl;
const USER: SessionUser = { id: 'usr-1', fullName: 'Ana', email: 'ana@upc.edu.pe', role: 'ADMIN', cardHolderId: null };

function setup(token: string | null) {
  const user = signal<SessionUser | null>(token ? USER : null);
  const session: SessionPort & { signOut: ReturnType<typeof vi.fn> } = {
    user,
    token: () => token,
    signOut: vi.fn(() => user.set(null)),
  };
  const router = { url: '/admin/readers', navigate: vi.fn(() => Promise.resolve(true)) };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: SESSION_PORT, useValue: session },
      { provide: Router, useValue: router },
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    connection: TestBed.inject(ServerConnection),
    session,
    router,
  };
}

describe('authInterceptor', () => {
  it('agrega Authorization: Bearer <token> a las llamadas de la API', () => {
    const { http, backend } = setup('jwt-123');
    http.get(`${API}/iot/readers`).subscribe();
    const req = backend.expectOne(`${API}/iot/readers`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    req.flush([]);
  });

  it('no envía el token en el sign-in ni a otros dominios', () => {
    const { http, backend } = setup('jwt-123');
    http.post(`${API}/auth/sign-in`, {}).subscribe();
    http.get('/i18n/es.json').subscribe();
    expect(backend.expectOne(`${API}/auth/sign-in`).request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne('/i18n/es.json').request.headers.has('Authorization')).toBe(false);
  });

  it('ante un 401 fuera del sign-in borra la sesión y lleva al login con el aviso de sesión expirada', async () => {
    const { http, backend, session, router } = setup('jwt-vencido');
    const call = firstValueFrom(http.get(`${API}/credentials`));
    backend.expectOne(`${API}/credentials`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(call).rejects.toBeTruthy();
    expect(session.signOut).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { [SESSION_EXPIRED_PARAM]: 1, returnUrl: '/admin/readers' },
    });
  });

  it('un 401 del sign-in (credenciales incorrectas) no cierra ninguna sesión', async () => {
    const { http, backend, session, router } = setup(null);
    const call = firstValueFrom(http.post(`${API}/auth/sign-in`, {}));
    backend.expectOne(`${API}/auth/sign-in`).flush({ code: 'INVALID_CREDENTIALS' }, { status: 401, statusText: 'Unauthorized' });
    await expect(call).rejects.toBeTruthy();
    expect(session.signOut).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('un 403 no cierra la sesión', async () => {
    const { http, backend, session } = setup('jwt-123');
    const call = firstValueFrom(http.get(`${API}/class-sessions/mine`));
    backend.expectOne(`${API}/class-sessions/mine`).flush(null, { status: 403, statusText: 'Forbidden' });
    await expect(call).rejects.toBeTruthy();
    expect(session.signOut).not.toHaveBeenCalled();
  });

  it('marca el servidor como inalcanzable si no hay respuesta, y alcanzable cuando responde', async () => {
    const { http, backend, connection } = setup('jwt-123');
    const failed = firstValueFrom(http.get(`${API}/iot/readers`));
    backend.expectOne(`${API}/iot/readers`).error(new ProgressEvent('error'));
    await expect(failed).rejects.toBeTruthy();
    expect(connection.unreachable()).toBe(true);

    const ok = firstValueFrom(http.get(`${API}/iot/readers`));
    backend.expectOne(`${API}/iot/readers`).flush([]);
    await ok;
    expect(connection.unreachable()).toBe(false);
  });
});
