import { LocalDateTime, addMinutes, timePart } from '../../../shared/domain/date-time';

export type SessionType = 'CLASS' | 'MEETING';
/** Estados conocidos; la API puede agregar otros. */
export type SessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'FINISHED';

export interface SessionProps {
  id: string;
  type: SessionType;
  /** null en reuniones. */
  scheduleId: string | null;
  title: string;
  spaceId: string;
  date: string;
  scheduledStart: LocalDateTime;
  scheduledEnd: LocalDateTime;
  toleranceMinutes: number;
  status: SessionStatus | string;
}

/**
 * Clase o reunión tal como la devuelve la API. El inicio (primera marca del docente), el cierre y el
 * cierre automático con ABSENT los hace el backend.
 */
export class Session {
  readonly id: string;
  readonly type: SessionType;
  readonly scheduleId: string | null;
  readonly title: string;
  readonly spaceId: string;
  readonly date: string;
  readonly scheduledStart: LocalDateTime;
  readonly scheduledEnd: LocalDateTime;
  readonly toleranceMinutes: number;
  readonly status: SessionStatus | string;

  constructor(props: SessionProps) {
    this.id = props.id;
    this.type = props.type;
    this.scheduleId = props.scheduleId;
    this.title = props.title;
    this.spaceId = props.spaceId;
    this.date = props.date;
    this.scheduledStart = props.scheduledStart;
    this.scheduledEnd = props.scheduledEnd;
    this.toleranceMinutes = props.toleranceMinutes;
    this.status = props.status;
  }

  isMeeting(): boolean {
    return this.type === 'MEETING';
  }

  isScheduled(): boolean {
    return this.status === 'SCHEDULED';
  }

  isFinished(): boolean {
    return this.status === 'FINISHED';
  }

  /** "10:00–11:30" */
  timeRange(): string {
    return `${timePart(this.scheduledStart)}–${timePart(this.scheduledEnd)}`;
  }

  /** Para mostrar "Puntual hasta las HH:mm" (inicio + tolerancia de la sesión). */
  punctualUntil(): LocalDateTime {
    return addMinutes(this.scheduledStart, this.toleranceMinutes);
  }
}
