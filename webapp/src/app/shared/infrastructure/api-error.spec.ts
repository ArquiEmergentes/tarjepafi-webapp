import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { errorMessageKey, errorMessageParams, toApiProblem } from './api-error';

const problem = (status: number, body: unknown, headers?: HttpHeaders) =>
  toApiProblem(new HttpErrorResponse({ status, error: body, headers }));

describe('toApiProblem', () => {
  it('lee el code, el detail y los fields de un problem document RFC 9457', () => {
    const p = problem(400, {
      title: 'Bad Request', status: 400, code: 'VALIDATION_FAILED', detail: 'Invalid body',
      fields: [{ field: 'email', message: 'must not be blank' }],
    });
    expect(p.status).toBe(400);
    expect(p.code).toBe('VALIDATION_FAILED');
    expect(p.detail).toBe('Invalid body');
    expect(p.fields).toEqual([{ field: 'email', message: 'must not be blank' }]);
    expect(p.kind).toBe('http');
  });

  it('lee errors[] de READER_CONFIGURATION_INVALID', () => {
    const p = problem(400, { code: 'READER_CONFIGURATION_INVALID', errors: ['FIRMWARE_FORMAT', 'HEARTBEAT_INTERVAL_INVALID'] });
    expect(p.errors).toEqual(['FIRMWARE_FORMAT', 'HEARTBEAT_INTERVAL_INVALID']);
  });

  it('toma retryAfterSeconds del cuerpo o, si falta, de la cabecera Retry-After', () => {
    expect(problem(429, { code: 'TOO_MANY_ATTEMPTS', retryAfterSeconds: 240 }).retryAfterSeconds).toBe(240);
    expect(problem(429, { code: 'TOO_MANY_ATTEMPTS' }, new HttpHeaders({ 'Retry-After': '300' })).retryAfterSeconds).toBe(300);
  });

  it('un 401 sin cuerpo no tiene code', () => {
    const p = problem(401, null);
    expect(p.status).toBe(401);
    expect(p.code).toBeNull();
  });

  it('distingue la falta de respuesta (red) y el timeout', () => {
    expect(problem(0, new ProgressEvent('error')).kind).toBe('network');
    expect(toApiProblem(new TimeoutError()).kind).toBe('timeout');
  });
});

describe('errorMessageKey', () => {
  it('usa errors.<code> para los códigos mapeados', () => {
    expect(errorMessageKey(problem(409, { code: 'ACTION_NOT_ALLOWED' }))).toBe('errors.ACTION_NOT_ALLOWED');
    expect(errorMessageKey(problem(401, { code: 'INVALID_CREDENTIALS' }))).toBe('errors.INVALID_CREDENTIALS');
  });

  it('usa un mensaje genérico para un code no mapeado', () => {
    expect(errorMessageKey(problem(422, { code: 'SOMETHING_NEW' }))).toBe('errors.UNKNOWN');
    expect(errorMessageKey(problem(409, { code: 'SOMETHING_NEW' }))).toBe('errors.CONFLICT');
  });

  it('usa el estado HTTP cuando no hay code', () => {
    expect(errorMessageKey(problem(403, null))).toBe('errors.FORBIDDEN');
    expect(errorMessageKey(problem(404, null))).toBe('errors.NOT_FOUND');
    expect(errorMessageKey(problem(500, null))).toBe('errors.SERVER');
    expect(errorMessageKey(problem(400, { detail: 'Failed to read request' }))).toBe('errors.BAD_REQUEST');
  });

  it('tiene mensajes para la red y el timeout', () => {
    expect(errorMessageKey(problem(0, null))).toBe('errors.NETWORK');
    expect(errorMessageKey(toApiProblem(new TimeoutError()))).toBe('errors.TIMEOUT');
  });

  it('convierte retryAfterSeconds en minutos redondeando hacia arriba', () => {
    expect(errorMessageParams(problem(429, { code: 'TOO_MANY_ATTEMPTS', retryAfterSeconds: 241 }))).toEqual({ minutes: 5 });
    expect(errorMessageParams(problem(429, { code: 'TOO_MANY_ATTEMPTS', retryAfterSeconds: 20 }))).toEqual({ minutes: 1 });
    expect(errorMessageParams(problem(400, { code: 'VALIDATION_FAILED' }))).toEqual({});
  });
});
