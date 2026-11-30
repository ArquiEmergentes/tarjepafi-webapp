import { LocalDateTime } from '../../../shared/domain/date-time';
import { CardHolder } from './card-holder.entity';

/** Estados conocidos; la API puede agregar otros (se muestran en tono neutro). */
export type CredentialStatus = 'ACTIVE' | 'BLOCKED' | 'LOST' | 'DEACTIVATED';
export type CredentialAction = 'BLOCK' | 'REPORT_LOST' | 'DEACTIVATE' | 'REACTIVATE';

export const CREDENTIAL_STATUSES: readonly CredentialStatus[] = ['ACTIVE', 'BLOCKED', 'LOST', 'DEACTIVATED'];

/** Ruta de la acción en la API: `POST /credentials/{id}/{ruta}`. */
export const CREDENTIAL_ACTION_PATHS: Record<CredentialAction, string> = {
  BLOCK: 'block',
  REPORT_LOST: 'report-lost',
  DEACTIVATE: 'deactivate',
  REACTIVATE: 'reactivate',
};

export interface CredentialProps {
  id: string;
  cardUid: string;
  /** null = tarjeta en stock, sin titular vinculado. */
  cardHolderId: string | null;
  status: CredentialStatus | string;
  issuedAt: LocalDateTime;
  statusChangedAt: LocalDateTime;
  lastUsedAt: LocalDateTime | null;
  /** Lo que el estado actual permite, según el backend (habilita los botones). */
  availableActions: readonly CredentialAction[];
  holder: CardHolder | null;
}

/**
 * Tarjeta NFC tal como la devuelve la API. La máquina de estados vive en el backend: aquí solo se
 * consultan `availableActions` para habilitar botones.
 */
export class Credential {
  readonly id: string;
  readonly cardUid: string;
  readonly cardHolderId: string | null;
  readonly status: CredentialStatus | string;
  readonly issuedAt: LocalDateTime;
  readonly statusChangedAt: LocalDateTime;
  readonly lastUsedAt: LocalDateTime | null;
  readonly holder: CardHolder | null;
  private readonly actions: readonly CredentialAction[];

  constructor(props: CredentialProps) {
    this.id = props.id;
    this.cardUid = props.cardUid;
    this.cardHolderId = props.cardHolderId;
    this.status = props.status;
    this.issuedAt = props.issuedAt;
    this.statusChangedAt = props.statusChangedAt;
    this.lastUsedAt = props.lastUsedAt;
    this.holder = props.holder;
    this.actions = props.availableActions;
  }

  isActive(): boolean {
    return this.status === 'ACTIVE';
  }

  isLinked(): boolean {
    return this.cardHolderId !== null;
  }

  /** Acciones que el backend permite en el estado actual. */
  availableActions(): readonly CredentialAction[] {
    return this.actions;
  }

  can(action: CredentialAction): boolean {
    return this.actions.includes(action);
  }
}
