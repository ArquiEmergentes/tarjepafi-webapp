import { LocalDateTime } from '../../../shared/domain/date-time';
import { ReaderConfiguration } from './reader-configuration';

/** Estados conocidos; la API puede agregar otros (se muestran en tono neutro). */
export type ReaderStatus = 'REGISTERED' | 'ACTIVE' | 'INACTIVE' | 'OFFLINE' | 'DEGRADED' | 'MAINTENANCE';
export type DeviceType = 'CLASSROOM_READER' | 'TURNSTILE' | 'DOOR_READER' | 'DESK_READER';
export type ReaderAction = 'ACTIVATE' | 'DEACTIVATE' | 'START_MAINTENANCE' | 'END_MAINTENANCE';

export const READER_STATUSES: readonly ReaderStatus[] = ['ACTIVE', 'DEGRADED', 'OFFLINE', 'REGISTERED', 'INACTIVE', 'MAINTENANCE'];
export const DEVICE_TYPES: readonly DeviceType[] = ['CLASSROOM_READER', 'TURNSTILE', 'DOOR_READER', 'DESK_READER'];

/** Ruta de la acción en la API: `POST /iot/readers/{id}/{ruta}`. */
export const READER_ACTION_PATHS: Record<ReaderAction, string> = {
  ACTIVATE: 'activate',
  DEACTIVATE: 'deactivate',
  START_MAINTENANCE: 'start-maintenance',
  END_MAINTENANCE: 'end-maintenance',
};

export interface ReaderProps {
  id: string;
  name: string;
  deviceType: DeviceType;
  spaceId: string;
  status: ReaderStatus | string;
  configuration: ReaderConfiguration;
  registeredAt: LocalDateTime;
  lastSeenAt: LocalDateTime | null;
  /** Lo que el estado actual permite, según el backend. */
  availableActions: readonly ReaderAction[];
}

/**
 * Lector NFC tal como lo devuelve la API. Los estados, la conectividad (OFFLINE tras 3 heartbeats) y las
 * transiciones las maneja el backend; aquí solo se leen.
 */
export class Reader {
  readonly id: string;
  readonly name: string;
  readonly deviceType: DeviceType;
  readonly spaceId: string;
  readonly status: ReaderStatus | string;
  readonly configuration: ReaderConfiguration;
  readonly registeredAt: LocalDateTime;
  readonly lastSeenAt: LocalDateTime | null;
  private readonly actions: readonly ReaderAction[];

  constructor(props: ReaderProps) {
    this.id = props.id;
    this.name = props.name;
    this.deviceType = props.deviceType;
    this.spaceId = props.spaceId;
    this.status = props.status;
    this.configuration = { ...props.configuration };
    this.registeredAt = props.registeredAt;
    this.lastSeenAt = props.lastSeenAt;
    this.actions = props.availableActions;
  }

  /** Para mostrar el LED y los avisos: según la API, solo ACTIVE y DEGRADED procesan lecturas. */
  isInService(): boolean {
    return this.status === 'ACTIVE' || this.status === 'DEGRADED';
  }

  availableActions(): readonly ReaderAction[] {
    return this.actions;
  }

  can(action: ReaderAction): boolean {
    return this.actions.includes(action);
  }
}
