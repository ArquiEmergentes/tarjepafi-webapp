import { LocalDateTime } from '../../../shared/domain/date-time';

export type AccessType = 'CAMPUS_ENTRY' | 'CAMPUS_EXIT' | 'SPACE_ACCESS';
export type AccessDecision = 'GRANTED' | 'DENIED';
/** Motivos conocidos; la API puede agregar otros (se muestran tal cual). */
export type DenialReason =
  | 'NONE'
  | 'CARD_NOT_REGISTERED'
  | 'CARD_INACTIVE'
  | 'UNAUTHORIZED_ROLE'
  | 'SPACE_IN_MAINTENANCE'
  | 'NO_RESERVATION'
  | 'RESERVATION_NOT_STARTED'
  | 'RESERVATION_EXPIRED';

export interface AccessRecordProps {
  id: string;
  /** Posición en la lista por cursor (`after`). */
  cursor: string;
  tapEventId: string;
  cardUid: string;
  credentialId: string | null;
  cardHolderId: string | null;
  spaceId: string;
  readerId: string;
  accessType: AccessType | string;
  decision: AccessDecision | string;
  denialReason: DenialReason | string;
  attemptedAt: LocalDateTime;
}

/** Intento de acceso a un espacio o al campus (US12). La decisión la toma el backend en cada lectura. */
export class AccessRecord {
  readonly id: string;
  readonly cursor: string;
  readonly tapEventId: string;
  readonly cardUid: string;
  readonly credentialId: string | null;
  readonly cardHolderId: string | null;
  readonly spaceId: string;
  readonly readerId: string;
  readonly accessType: AccessType | string;
  readonly decision: AccessDecision | string;
  readonly denialReason: DenialReason | string;
  readonly attemptedAt: LocalDateTime;

  constructor(props: AccessRecordProps) {
    this.id = props.id;
    this.cursor = props.cursor;
    this.tapEventId = props.tapEventId;
    this.cardUid = props.cardUid;
    this.credentialId = props.credentialId;
    this.cardHolderId = props.cardHolderId;
    this.spaceId = props.spaceId;
    this.readerId = props.readerId;
    this.accessType = props.accessType;
    this.decision = props.decision;
    this.denialReason = props.denialReason;
    this.attemptedAt = props.attemptedAt;
  }

  isGranted(): boolean {
    return this.decision === 'GRANTED';
  }
}
