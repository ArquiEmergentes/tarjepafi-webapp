import { LocalDateTime } from '../../../shared/domain/date-time';

/** Resultado de una lectura; `PENDING` mientras el backend la resuelve. */
export type TapOutcome = 'PENDING' | 'ATTENDANCE' | 'ACCESS' | 'WORK_SHIFT' | 'REJECTED';
/** Cómo se ve el mensaje en la pantalla del lector. */
export type TapTone = 'success' | 'info' | 'error';
/** `READER`: lector real (Wokwi); `SIMULATOR`: botón "Pasar tarjeta" de la web. */
export type TapSource = 'READER' | 'SIMULATOR';

export interface CardTapEventProps {
  id: string;
  /** Posición en la lista por cursor (`after`). */
  cursor: string;
  readerId: string;
  cardUid: string;
  /** Hora de la lectura; si `buffered`, la hora original en que el lector la guardó sin conexión. */
  tappedAt: LocalDateTime;
  outcome: TapOutcome | string;
  tone: TapTone | null;
  messageKey: string | null;
  messageParams: Record<string, string | number> | null;
  /** Texto en español que mostró el lector. */
  displayMessage: string;
  source: TapSource | string;
  /** true si el lector la guardó sin conexión y la envió después. */
  buffered: boolean;
}

/** Lectura NFC tal como la resuelve el backend (reglas de asistencia y de acceso). */
export class CardTapEvent {
  readonly id: string;
  readonly cursor: string;
  readonly readerId: string;
  readonly cardUid: string;
  readonly tappedAt: LocalDateTime;
  readonly outcome: TapOutcome | string;
  readonly tone: TapTone | null;
  readonly messageKey: string | null;
  readonly messageParams: Record<string, string | number> | null;
  readonly displayMessage: string;
  readonly source: TapSource | string;
  readonly buffered: boolean;

  constructor(props: CardTapEventProps) {
    this.id = props.id;
    this.cursor = props.cursor;
    this.readerId = props.readerId;
    this.cardUid = props.cardUid;
    this.tappedAt = props.tappedAt;
    this.outcome = props.outcome;
    this.tone = props.tone;
    this.messageKey = props.messageKey;
    this.messageParams = props.messageParams;
    this.displayMessage = props.displayMessage;
    this.source = props.source;
    this.buffered = props.buffered;
  }

  isPending(): boolean {
    return this.outcome === 'PENDING';
  }

  wasRejected(): boolean {
    return this.outcome === 'REJECTED';
  }

  /** Tono para pintar la pantalla; las lecturas antiguas pueden venir sin `tone`. */
  displayTone(): TapTone | 'pending' {
    if (this.isPending()) return 'pending';
    return this.tone ?? (this.wasRejected() ? 'error' : 'success');
  }
}
