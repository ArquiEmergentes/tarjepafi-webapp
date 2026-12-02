import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { TimeoutError, finalize, tap, throwError, timeout, timer } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { REQUEST_TIMEOUT_MS, SLOW_REQUEST_MS, ServerConnection } from '../application/server-connection.service';
import { SESSION_PORT } from '../application/session.port';

const SIGN_IN_PATH = '/auth/sign-in';

/** Query param con el que el login muestra "Tu sesión expiró. Inicia sesión otra vez.". */
export const SESSION_EXPIRED_PARAM = 'expired';

/**
 * Interceptor de la API de TarjePAFI:
 * - agrega `Authorization: Bearer <token>` (excepto en el sign-in);
 * - un `401` fuera del sign-in borra la sesión y lleva al login con el aviso de sesión expirada;
 * - avisa al `ServerConnection` si la petición tarda (arranque en frío) o no obtiene respuesta,
 *   y corta la espera a los `REQUEST_TIMEOUT_MS`.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) return next(req);

  const session = inject(SESSION_PORT);
  const router = inject(Router);
  const connection = inject(ServerConnection);
  const isSignIn = req.url.endsWith(SIGN_IN_PATH);

  const token = isSignIn ? null : session.token();
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  let slow = false;
  const slowTimer = timer(SLOW_REQUEST_MS).subscribe(() => {
    slow = true;
    connection.requestSlow();
  });

  return next(request).pipe(
    timeout({ first: REQUEST_TIMEOUT_MS }),
    tap({ next: () => connection.reachable() }),
    catchError((error: unknown) => {
      if (error instanceof TimeoutError || (error instanceof HttpErrorResponse && error.status === 0)) {
        connection.unreachableNow();
      } else {
        connection.reachable();
      }
      if (error instanceof HttpErrorResponse && error.status === 401 && !isSignIn && session.user()) {
        session.signOut();
        void router.navigate(['/login'], { queryParams: { [SESSION_EXPIRED_PARAM]: 1, returnUrl: router.url } });
      }
      return throwError(() => error);
    }),
    finalize(() => {
      slowTimer.unsubscribe();
      if (slow) connection.slowRequestDone();
    }),
  );
};
