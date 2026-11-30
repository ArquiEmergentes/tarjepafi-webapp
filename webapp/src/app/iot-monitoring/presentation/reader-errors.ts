import { ApiProblem } from '../../shared/infrastructure/api-error';
import { ConfigurationError } from '../domain/model/reader-configuration';

/** Error que se pinta bajo un campo del registro o de la configuración (`readers.errors.*`). */
export type ReaderFieldError =
  | ConfigurationError
  | 'ID_FORMAT'
  | 'ID_TAKEN'
  | 'NAME_REQUIRED'
  | 'TYPE_REQUIRED'
  | 'SPACE_REQUIRED';

const CONFIGURATION_ERRORS: readonly string[] = [
  'MODE_REQUIRED', 'COMMUNICATION_INTERVAL_INVALID', 'HEARTBEAT_INTERVAL_INVALID', 'HEARTBEAT_LOWER_THAN_COMMUNICATION', 'FIRMWARE_FORMAT',
];

/** Campo de `VALIDATION_FAILED.fields` → error del campo. */
const FIELD_TO_ERROR: Record<string, ReaderFieldError> = {
  id: 'ID_FORMAT',
  name: 'NAME_REQUIRED',
  deviceType: 'TYPE_REQUIRED',
  spaceId: 'SPACE_REQUIRED',
  readerMode: 'MODE_REQUIRED',
  communicationInterval: 'COMMUNICATION_INTERVAL_INVALID',
  heartbeatInterval: 'HEARTBEAT_INTERVAL_INVALID',
  firmwareVersion: 'FIRMWARE_FORMAT',
};

/**
 * Traduce un error de `POST /iot/readers` o `PUT /iot/readers/{id}/configuration` a errores por campo.
 * Si no corresponde a ningún campo devuelve [] y la vista muestra el mensaje general (`errorMessageKey`).
 */
export function readerFieldErrors(problem: ApiProblem): ReaderFieldError[] {
  switch (problem.code) {
    case 'READER_CONFIGURATION_INVALID':
      return problem.errors.filter((e): e is ConfigurationError => CONFIGURATION_ERRORS.includes(e));
    case 'READER_ID_INVALID':
      return ['ID_FORMAT'];
    case 'READER_ID_TAKEN':
      return ['ID_TAKEN'];
    case 'VALIDATION_FAILED': {
      const errors = problem.fields
        .map((f) => FIELD_TO_ERROR[f.field.split('.').at(-1) ?? ''])
        .filter((e): e is ReaderFieldError => !!e);
      return [...new Set(errors)];
    }
    default:
      return [];
  }
}
