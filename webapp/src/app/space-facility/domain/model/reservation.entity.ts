import { LocalDateTime } from '../../../shared/domain/date-time';

/** Estados conocidos; la API puede agregar otros (se muestran en tono neutro). */
export type ReservationStatus = 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'FORFEITED';

export interface ReservationProps {
  id: string;
  /** "RES-2026-04872" */
  reservationCode: string;
  spaceId: string;
  cardHolderId: string;
  startTime: LocalDateTime;
  endTime: LocalDateTime;
  status: ReservationStatus | string;
  /** Inicio + 10 minutos: hasta entonces el titular puede pasar su tarjeta. */
  checkInWindowEnd: LocalDateTime;
  checkedInAt: LocalDateTime | null;
  createdAt: LocalDateTime;
}

/**
 * Reserva de un espacio con política `RESERVATION_REQUIRED` (US03, US28). El check-in, la liberación a los
 * 10 minutos (FORFEITED) y el cierre (COMPLETED) los hace el backend.
 */
export class Reservation {
  readonly id: string;
  readonly reservationCode: string;
  readonly spaceId: string;
  readonly cardHolderId: string;
  readonly startTime: LocalDateTime;
  readonly endTime: LocalDateTime;
  readonly status: ReservationStatus | string;
  readonly checkInWindowEnd: LocalDateTime;
  readonly checkedInAt: LocalDateTime | null;
  readonly createdAt: LocalDateTime;

  constructor(props: ReservationProps) {
    this.id = props.id;
    this.reservationCode = props.reservationCode;
    this.spaceId = props.spaceId;
    this.cardHolderId = props.cardHolderId;
    this.startTime = props.startTime;
    this.endTime = props.endTime;
    this.status = props.status;
    this.checkInWindowEnd = props.checkInWindowEnd;
    this.checkedInAt = props.checkedInAt;
    this.createdAt = props.createdAt;
  }

  /**
   * Muestra el botón "Cancelar" solo para reservas CONFIRMED, como documenta la API (`409 INVALID_RESERVATION_STATE`
   * en otro caso). Si el estado cambió en el servidor, la API responde el error y se muestra.
   */
  isConfirmed(): boolean {
    return this.status === 'CONFIRMED';
  }
}

/** Una estadía en el campus: de una entrada concedida a la siguiente salida concedida (TS30). */
export interface CampusPresence {
  entryAt: LocalDateTime;
  exitAt: LocalDateTime | null;
  /** null mientras sigue dentro (no se suma al total). */
  durationMinutes: number | null;
  status: 'OPEN' | 'CLOSED' | string;
}

/** `GET /card-holders/{id}/campus-presences?from=&to=`. */
export interface CampusPresences {
  items: CampusPresence[];
  totalMinutes: number;
}
