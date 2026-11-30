import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CardHolder } from '../domain/model/card-holder.entity';
import { Credential } from '../domain/model/credential.entity';
import { CardHoldersApiEndpoint, CredentialsApiEndpoint } from '../infrastructure/credentials-api-endpoints';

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

  /** Todas las tarjetas, cada una con su titular. */
  credentials(): Promise<Credential[]> {
    return firstValueFrom(this.credentialsApi.search());
  }
}
