import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';

/** Error de un campo en `400 VALIDATION_FAILED`. */
export interface FieldProblem {
  field: string;
  message: string;
}

/**
 * Error de la API normalizado. El backend responde problem documents RFC 9457 con un `code` estable
 * (ver `docs/API.md` del backend); aquí se agregan los fallos de red y el timeout del arranque en frío.
 */
export interface ApiProblem {
  /** Código HTTP; 0 si no hubo respuesta (red, CORS o timeout). */
  status: number;
  /** `code` del problem document, o null (por ejemplo, 401 sin cuerpo o 403 por rol). */
  code: string | null;
  detail: string | null;
  /** `fields` de `VALIDATION_FAILED`. */
  fields: FieldProblem[];
  /** `errors` de `READER_CONFIGURATION_INVALID`. */
  errors: string[];
  /** `retryAfterSeconds` de `429 TOO_MANY_ATTEMPTS`. */
  retryAfterSeconds: number | null;
  /** `network`: sin respuesta; `timeout`: el servidor no respondió a tiempo. */
  kind: 'http' | 'network' | 'timeout';
}

/** Códigos de error documentados en la API que tienen texto propio en `errors.*` (es.json / en.json). */
export const API_ERROR_CODES: ReadonlySet<string> = new Set([
  // Generales e IAM
  'VALIDATION_FAILED', 'INVALID_EMAIL', 'INVALID_CREDENTIALS', 'INVALID_TOKEN', 'ACCOUNT_DISABLED', 'TOO_MANY_ATTEMPTS',
  'INVALID_CURSOR', 'INVALID_RANGE',
  // Credentials
  'HOLDER_NOT_FOUND', 'CREDENTIAL_NOT_FOUND', 'NOTE_REQUIRED', 'ACTION_NOT_ALLOWED', 'HOLDER_HAS_ACTIVE_CARD',
  'ALREADY_LINKED', 'ENROLLMENT_NOT_COMPLETED', 'PERMISSION_NOT_FOUND',
  // IoT
  'READER_ID_INVALID', 'READER_CONFIGURATION_INVALID', 'READER_NOT_FOUND', 'READER_ID_TAKEN', 'INCIDENT_NOT_FOUND',
  'INCIDENT_ALREADY_RESOLVED', 'TAP_EVENT_NOT_FOUND', 'INVALID_CARD_UID',
  // Academic Attendance
  'SESSION_NOT_FOUND', 'NOT_YOUR_SESSION', 'SESSION_NOT_STARTED', 'NOTHING_TO_CONFIRM', 'STUDENT_NOT_ENROLLED',
  // Space & Facility y reservas
  'SPACE_NOT_FOUND', 'SPACE_CODE_EXISTS', 'INVALID_SPACE_TYPE', 'INVALID_CAPACITY', 'INVALID_ACCESS_POLICY', 'INVALID_ROLE',
  'INVALID_SPACE_STATUS', 'INVALID_TIME_SLOT', 'SPACE_NOT_RESERVABLE', 'HOLDER_WITHOUT_ACTIVE_CREDENTIAL',
  'ROLE_NOT_ALLOWED', 'SLOT_NOT_IN_FUTURE', 'RESERVATION_OVERLAP', 'INVALID_RESERVATION_STATE', 'RESERVATION_NOT_FOUND',
  // Data Management
  'INVALID_DATA_TYPE', 'INVALID_SOURCE_CONTEXT', 'INVALID_REPORT_TYPE', 'INVALID_PERIOD', 'REPORT_NOT_FOUND',
]);

type Json = Record<string, unknown>;

const asString = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

/** Convierte cualquier error de HttpClient (o un timeout de RxJS) en un `ApiProblem`. */
export function toApiProblem(error: unknown): ApiProblem {
  const empty: ApiProblem = {
    status: 0, code: null, detail: null, fields: [], errors: [], retryAfterSeconds: null, kind: 'network',
  };
  if (error instanceof TimeoutError) return { ...empty, kind: 'timeout' };
  if (!(error instanceof HttpErrorResponse)) return empty;
  if (error.status === 0) return empty;

  const body: Json = error.error && typeof error.error === 'object' ? (error.error as Json) : {};
  const fields = Array.isArray(body['fields'])
    ? (body['fields'] as Json[]).map((f) => ({ field: String(f['field'] ?? ''), message: String(f['message'] ?? '') }))
    : [];
  const errors = Array.isArray(body['errors']) ? (body['errors'] as unknown[]).map(String) : [];
  const fromBody = Number(body['retryAfterSeconds']);
  const fromHeader = Number(error.headers?.get('Retry-After'));
  const retryAfterSeconds = Number.isFinite(fromBody) && fromBody > 0
    ? fromBody
    : Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : null;

  return {
    status: error.status,
    code: asString(body['code']),
    detail: asString(body['detail']),
    fields,
    errors,
    retryAfterSeconds,
    kind: 'http',
  };
}

/**
 * Clave i18n del mensaje para un error: `errors.<code>` si el código está mapeado; si no, un mensaje
 * genérico según el tipo de fallo o el estado HTTP.
 */
export function errorMessageKey(problem: ApiProblem): string {
  if (problem.code && API_ERROR_CODES.has(problem.code)) return `errors.${problem.code}`;
  if (problem.kind === 'timeout') return 'errors.TIMEOUT';
  if (problem.kind === 'network') return 'errors.NETWORK';
  if (problem.status === 403) return 'errors.FORBIDDEN';
  if (problem.status === 404) return 'errors.NOT_FOUND';
  if (problem.status === 409) return 'errors.CONFLICT';
  if (problem.status === 400) return 'errors.BAD_REQUEST';
  if (problem.status >= 500) return 'errors.SERVER';
  return 'errors.UNKNOWN';
}

/** Parámetros de interpolación del mensaje (minutos de espera del 429). */
export function errorMessageParams(problem: ApiProblem): Record<string, unknown> {
  return problem.retryAfterSeconds ? { minutes: Math.max(1, Math.ceil(problem.retryAfterSeconds / 60)) } : {};
}
