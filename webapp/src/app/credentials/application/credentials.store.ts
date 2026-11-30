import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { CardHolder, HolderRole } from '../domain/model/card-holder.entity';
import { CREDENTIAL_STATUSES, Credential, CredentialAction, CredentialStatus } from '../domain/model/credential.entity';
import { CredentialPermission, PermissionEffect } from '../domain/model/credential-permission.entity';
import { CredentialStatusChange } from '../domain/model/credential-status-change.entity';
import { CardHoldersApiEndpoint, CredentialFilters, CredentialsApiEndpoint } from '../infrastructure/credentials-api-endpoints';

export type CommandResult<T> = { ok: true; value: T } | { ok: false; problem: ApiProblem };

export interface CredentialRow {
  credential: Credential;
  holder: CardHolder | null;
}

/** Largo máximo de la nota en el formulario. */
export const NOTE_MAX_LENGTH = 255;

export const toRow = (credential: Credential): CredentialRow => ({ credential, holder: credential.holder });

/**
 * Estado y casos de uso de Credentials. Cada acción es una llamada a la API: el backend valida el estado,
 * la nota obligatoria, la tarjeta activa única por titular y la matrícula, y escribe el historial.
 */
@Injectable({ providedIn: 'root' })
export class CredentialsStore {
  private readonly credentialsApi = inject(CredentialsApiEndpoint);
  private readonly holdersApi = inject(CardHoldersApiEndpoint);

  /** Todas las tarjetas (sin filtros), para los conteos por estado. */
  private readonly credentials = signal<Credential[]>([]);

  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly loaded = signal(false);

  readonly rows = computed<CredentialRow[]>(() => this.credentials().map(toRow));
  readonly countByStatus = computed(() => {
    const counts = Object.fromEntries(CREDENTIAL_STATUSES.map((s) => [s, 0])) as Record<CredentialStatus, number>;
    for (const c of this.credentials()) {
      if (c.status in counts) counts[c.status as CredentialStatus]++;
    }
    return counts;
  });
  readonly total = computed(() => this.credentials().length);

  /** `GET /credentials` sin filtros. */
  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.credentials.set(await firstValueFrom(this.credentialsApi.search()));
      this.loaded.set(true);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** `GET /credentials` con los filtros de la API (`status`, `q`). */
  async search(filters: CredentialFilters): Promise<CredentialRow[]> {
    return (await firstValueFrom(this.credentialsApi.search(filters))).map(toRow);
  }

  /** `GET /credentials/{id}`. */
  async get(id: string): Promise<CredentialRow> {
    const credential = await firstValueFrom(this.credentialsApi.getById(id));
    this.replace(credential);
    return toRow(credential);
  }

  history(credentialId: string): Promise<CredentialStatusChange[]> {
    return firstValueFrom(this.credentialsApi.history(credentialId));
  }

  permissions(credentialId: string): Promise<CredentialPermission[]> {
    return firstValueFrom(this.credentialsApi.permissions(credentialId));
  }

  findHolderByCode(code: string): Promise<CardHolder | null> {
    return firstValueFrom(this.holdersApi.findByCode(code));
  }

  searchHolders(q: string, role?: HolderRole): Promise<CardHolder[]> {
    return firstValueFrom(this.holdersApi.search({ q, role }));
  }

  // ---------- Casos de uso (todos en el backend) ----------

  /** Bloquear (nota obligatoria), reportar pérdida, dar de baja (US10) o reactivar (US13). */
  changeStatus(credentialId: string, action: CredentialAction, note?: string): Promise<CommandResult<Credential>> {
    return this.command(this.credentialsApi.runAction(credentialId, action, note?.trim() || undefined));
  }

  /** Vincula una tarjeta en stock o la pasa a otro titular (US11). */
  link(credentialId: string, holderCode: string): Promise<CommandResult<Credential>> {
    return this.command(this.credentialsApi.linkHolder(credentialId, holderCode.trim()));
  }

  /** Crea o reemplaza la excepción de la tarjeta para un espacio (US14). */
  async setPermission(credentialId: string, spaceId: string, effect: PermissionEffect): Promise<CommandResult<CredentialPermission>> {
    try {
      return { ok: true, value: await firstValueFrom(this.credentialsApi.setPermission(credentialId, spaceId, effect)) };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  async removePermission(credentialId: string, spaceId: string): Promise<CommandResult<null>> {
    try {
      await firstValueFrom(this.credentialsApi.removePermission(credentialId, spaceId));
      return { ok: true, value: null };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }

  /** Refleja en la lista una tarjeta que cambió (por ejemplo, tras la verificación de matrículas). */
  replace(credential: Credential): void {
    this.credentials.update((list) => {
      const found = list.some((c) => c.id === credential.id);
      return found ? list.map((c) => (c.id === credential.id ? credential : c)) : list;
    });
  }

  private async command(call: ReturnType<CredentialsApiEndpoint['runAction']>): Promise<CommandResult<Credential>> {
    try {
      const updated = await firstValueFrom(call);
      this.replace(updated);
      return { ok: true, value: updated };
    } catch (error) {
      return { ok: false, problem: toApiProblem(error) };
    }
  }
}
