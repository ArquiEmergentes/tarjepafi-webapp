import { CardTapEventProps } from '../domain/model/card-tap-event.entity';
import { IncidentProps } from '../domain/model/incident.entity';
import { DeviceType, ReaderAction } from '../domain/model/reader.entity';
import { ReaderConfiguration } from '../domain/model/reader-configuration';
import { TelemetrySampleProps } from '../domain/model/telemetry-sample.entity';

/** `Reader` de `/iot/readers`. */
export interface ReaderResource {
  id: string;
  name: string;
  deviceType: DeviceType;
  spaceId: string;
  status: string;
  configuration: ReaderConfiguration;
  registeredAt: string;
  lastSeenAt: string | null;
  availableActions: ReaderAction[] | null;
}

export type TelemetryResource = TelemetrySampleProps;

/** `TapEvent` de `/iot/tap-events`. */
export type CardTapEventResource = Omit<CardTapEventProps, 'buffered' | 'cursor'> & { cursor: string | number; buffered?: boolean };

export type IncidentResource = IncidentProps;

/** `GET /iot/readers/{id}`. */
export interface ReaderDetailResource {
  reader: ReaderResource;
  telemetry: TelemetryResource[];
  incidents: IncidentResource[];
  recentTaps: CardTapEventResource[];
}

/** Cuerpo de `POST /iot/readers`. */
export interface RegisterReaderBody {
  id: string;
  name: string;
  deviceType: DeviceType | null;
  spaceId: string | null;
  configuration: Partial<ReaderConfiguration>;
}
