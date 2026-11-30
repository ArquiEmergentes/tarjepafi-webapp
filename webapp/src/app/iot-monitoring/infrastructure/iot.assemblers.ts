import { CardTapEvent } from '../domain/model/card-tap-event.entity';
import { Incident } from '../domain/model/incident.entity';
import { Reader } from '../domain/model/reader.entity';
import { TelemetrySample } from '../domain/model/telemetry-sample.entity';
import { CardTapEventResource, IncidentResource, ReaderResource, TelemetryResource } from './iot.resources';

export class ReaderAssembler {
  toEntityFromResource(r: ReaderResource): Reader {
    return new Reader({ ...r, lastSeenAt: r.lastSeenAt ?? null, availableActions: r.availableActions ?? [] });
  }
}

export class TelemetryAssembler {
  toEntityFromResource(r: TelemetryResource): TelemetrySample {
    return new TelemetrySample(r);
  }
}

export class CardTapEventAssembler {
  toEntityFromResource(r: CardTapEventResource): CardTapEvent {
    return new CardTapEvent({
      ...r,
      cursor: String(r.cursor ?? ''),
      tone: r.tone ?? null,
      messageKey: r.messageKey ?? null,
      messageParams: r.messageParams ?? null,
      displayMessage: r.displayMessage ?? '',
      buffered: r.buffered ?? false,
    });
  }
}

export class IncidentAssembler {
  toEntityFromResource(r: IncidentResource): Incident {
    return new Incident({ ...r, resolvedAt: r.resolvedAt ?? null });
  }
}
