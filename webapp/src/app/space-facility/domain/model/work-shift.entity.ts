import { LocalDateTime } from '../../../shared/domain/date-time';

export type WorkShiftStatus = 'OPEN' | 'CLOSED';

export interface WorkShiftProps {
  id: string;
  cardHolderId: string;
  date: string;
  entryAt: LocalDateTime;
  exitAt: LocalDateTime | null;
  workedMinutes: number | null;
  status: WorkShiftStatus | string;
}

/**
 * Jornada de un trabajador (US24). Se abre y se cierra en el backend cuando el trabajador pasa su tarjeta por
 * la entrada y la salida del campus; aquí solo se lee.
 */
export class WorkShift {
  readonly id: string;
  readonly cardHolderId: string;
  readonly date: string;
  readonly entryAt: LocalDateTime;
  readonly exitAt: LocalDateTime | null;
  readonly workedMinutes: number | null;
  readonly status: WorkShiftStatus | string;

  constructor(props: WorkShiftProps) {
    this.id = props.id;
    this.cardHolderId = props.cardHolderId;
    this.date = props.date;
    this.entryAt = props.entryAt;
    this.exitAt = props.exitAt;
    this.workedMinutes = props.workedMinutes;
    this.status = props.status;
  }

  isOpen(): boolean {
    return this.status === 'OPEN';
  }
}
