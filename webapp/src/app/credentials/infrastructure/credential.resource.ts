import { CredentialAction, CredentialStatus } from '../domain/model/credential.entity';
import { StatusChangeReason } from '../domain/model/credential-status-change.entity';
import { PermissionEffect } from '../domain/model/credential-permission.entity';
import { CardHolderResource } from './card-holder.resource';

/** `Credential` de la API. */
export interface CredentialResource {
  id: string;
  cardUid: string;
  cardHolderId: string | null;
  status: CredentialStatus | string;
  issuedAt: string;
  statusChangedAt: string;
  lastUsedAt: string | null;
  availableActions: CredentialAction[] | null;
  holder: CardHolderResource | null;
}

/** Entrada de `GET /credentials/{id}/history`. */
export interface CredentialStatusChangeResource {
  id: string;
  credentialId: string;
  fromStatus: CredentialStatus;
  toStatus: CredentialStatus;
  reason: StatusChangeReason;
  changedBy: string;
  changedAt: string;
  note?: string | null;
}

/** `Permission` de `GET/PUT /credentials/{id}/permissions[/{spaceId}]`. */
export interface CredentialPermissionResource {
  id: string;
  credentialId: string;
  spaceId: string;
  effect: PermissionEffect;
}

/** Respuesta de la verificación de matrículas (vista previa y ejecución). */
export interface EnrollmentVerificationResource {
  executedAt: string;
  deadline: string;
  deadlinePassed: boolean;
  deactivated: CredentialResource[];
  unchangedCount: number;
  failedCount: number;
}
