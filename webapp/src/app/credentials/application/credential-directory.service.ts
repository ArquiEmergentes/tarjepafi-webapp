import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { LocalDateTime } from '../../shared/domain/date-time';
import { CardHolder, HolderRole } from '../domain/model/card-holder.entity';
import { Credential } from '../domain/model/credential.entity';
import { CardHoldersApiEndpoint, CredentialsApiEndpoint } from '../infrastructure/credentials-api-endpoints';

export interface CardLookup {
  credential: Credential;
  holder: CardHolder | null;
}

/** @deprecated Ver `CredentialDirectory.resolveAccess`. */
export interface AccessResolution {
  allowed: boolean;
  basis: 'EXCEPTION' | 'ROLE';
}

/**
 * Lectura de titulares y tarjetas para otros contextos (`GET /card-holders`, `GET /credentials`, solo ADMIN).
 */
@Injectable({ providedIn: 'root' })
export class CredentialDirectory {
  private readonly credentialsApi = inject(CredentialsApiEndpoint);
  private readonly holdersApi = inject(CardHoldersApiEndpoint);

  private readonly holderList = signal<CardHolder[]>([]);
  readonly holders = this.holderList.asReadonly();
  readonly holdersById = computed(() => new Map(this.holderList().map((h) => [h.id, h])));

  async loadHolders(): Promise<CardHolder[]> {
    const list = await firstValueFrom(this.holdersApi.search());
    this.holderList.set(list);
    return list;
  }

  async ensureHolders(): Promise<void> {
    if (this.holderList().length === 0) await this.loadHolders();
  }

  credentials(): Promise<Credential[]> {
    return firstValueFrom(this.credentialsApi.search());
  }

  /**
   * @deprecated Resolución de lecturas en el cliente (simulador de la fase 1). Se elimina en la fase 3, cuando
   * el simulador pase a `POST /iot/readers/{id}/taps`.
   */
  async findByUid(cardUid: string): Promise<CardLookup | null> {
    const uid = cardUid.trim().toUpperCase();
    const found = await firstValueFrom(this.credentialsApi.search({ q: uid }));
    const credential = found.find((c) => c.cardUid.toUpperCase() === uid);
    return credential ? { credential, holder: credential.holder } : null;
  }

  /** @deprecated Ver `findByUid`. El backend actualiza `lastUsedAt` en cada lectura. */
  async markUsed(_credential: Credential, _at: LocalDateTime): Promise<void> {
    // Sin efecto: lo hace el backend.
  }

  /** @deprecated Ver `findByUid`. La regla de acceso la aplica el backend en cada lectura. */
  async resolveAccess(credentialId: string, spaceId: string, role: HolderRole | null, allowedRoles: readonly HolderRole[]): Promise<AccessResolution> {
    const exception = (await firstValueFrom(this.credentialsApi.permissions(credentialId))).find((p) => p.spaceId === spaceId);
    if (exception) return { allowed: exception.allows(), basis: 'EXCEPTION' };
    return { allowed: role !== null && allowedRoles.includes(role), basis: 'ROLE' };
  }
}
