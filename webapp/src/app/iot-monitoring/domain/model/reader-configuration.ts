export type ReaderMode = 'ATTENDANCE' | 'ACCESS_CONTROL';

export interface ReaderConfiguration {
  readerMode: ReaderMode;
  /** Segundos entre envíos de datos. */
  communicationInterval: number;
  /** Segundos entre heartbeats. */
  heartbeatInterval: number;
  firmwareVersion: string;
}

/**
 * Reglas incumplidas que devuelve la API en `errors` de `400 READER_CONFIGURATION_INVALID`.
 * La validación la hace el backend; aquí solo se usan para pintar el error en su campo.
 */
export type ConfigurationError =
  | 'MODE_REQUIRED'
  | 'COMMUNICATION_INTERVAL_INVALID'
  | 'HEARTBEAT_INTERVAL_INVALID'
  | 'HEARTBEAT_LOWER_THAN_COMMUNICATION'
  | 'FIRMWARE_FORMAT';
