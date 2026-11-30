import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { CardHolder, HolderRole } from '../domain/model/card-holder.entity';
import { Credential, CredentialAction, CREDENTIAL_ACTION_PATHS, CredentialStatus } from '../domain/model/credential.entity';
import { CredentialPermission, PermissionEffect } from '../domain/model/credential-permission.entity';
import { CredentialStatusChange } from '../domain/model/credential-status-change.entity';
import { EnrollmentVerification } from '../domain/model/enrollment-verification';
import { CardHolderAssembler } from './card-holder.assembler';
import { CardHolderResource } from './card-holder.resource';
import {
  CredentialAssembler,
  CredentialPermissionAssembler,
  CredentialStatusChangeAssembler,
  EnrollmentVerificationAssembler,
} from './credential.assemblers';
import {
  CredentialPermissionResource,
  CredentialResource,
  CredentialStatusChangeResource,
  EnrollmentVerificationResource,
} from './credential.resource';

export interface CredentialFilters {
  status?: CredentialStatus | null;
  /** Texto en UID, nombre o código del titular. */
  q?: string | null;
  cardHolderId?: string | null;
}

/** `/credentials` (solo ADMIN): tarjetas, acciones, historial, permisos y verificación de matrículas. */
@Injectable({ providedIn: 'root' })
export class CredentialsApiEndpoint extends BaseApiEndpoint<Credential, CredentialResource> {
  private readonly historyAssembler = new CredentialStatusChangeAssembler();
  private readonly permissionAssembler = new CredentialPermissionAssembler();
  private readonly verificationAssembler = new EnrollmentVerificationAssembler();

  constructor() {
    super(inject(HttpClient), 'credentials', new CredentialAssembler());
  }

  search(filters: CredentialFilters = {}): Observable<Credential[]> {
    return this.getAll({ status: filters.status, q: filters.q?.trim(), cardHolderId: filters.cardHolderId });
  }

  /** `block` (nota obligatoria), `report-lost`, `deactivate`, `reactivate`: nota opcional. */
  runAction(id: string, action: CredentialAction, note?: string): Observable<Credential> {
    return this.action(id, CREDENTIAL_ACTION_PATHS[action], note ? { note } : {});
  }

  linkHolder(id: string, holderCode: string): Observable<Credential> {
    return this.action(id, 'link-holder', { holderCode });
  }

  history(id: string): Observable<CredentialStatusChange[]> {
    return this.http
      .get<CredentialStatusChangeResource[]>(this.url(id, 'history'))
      .pipe(map((list) => list.map((r) => this.historyAssembler.toEntityFromResource(r))));
  }

  permissions(id: string): Observable<CredentialPermission[]> {
    return this.http
      .get<CredentialPermissionResource[]>(this.url(id, 'permissions'))
      .pipe(map((list) => list.map((r) => this.permissionAssembler.toEntityFromResource(r))));
  }

  /** Crea o reemplaza la excepción de la tarjeta para un espacio. */
  setPermission(id: string, spaceId: string, effect: PermissionEffect): Observable<CredentialPermission> {
    return this.http
      .put<CredentialPermissionResource>(this.url(id, 'permissions', spaceId), { effect })
      .pipe(map((r) => this.permissionAssembler.toEntityFromResource(r)));
  }

  removePermission(id: string, spaceId: string): Observable<void> {
    return this.http.delete<void>(this.url(id, 'permissions', spaceId));
  }

  /** Qué tarjetas desactivaría la verificación de matrículas, sin cambiar nada. */
  enrollmentPreview(): Observable<EnrollmentVerification> {
    return this.http
      .get<EnrollmentVerificationResource>(this.url('enrollment-verification', 'preview'))
      .pipe(map((r) => this.verificationAssembler.toEntityFromResource(r)));
  }

  /** Ejecuta la verificación de matrículas ahora. */
  runEnrollmentVerification(): Observable<EnrollmentVerification> {
    return this.http
      .post<EnrollmentVerificationResource>(this.url('enrollment-verification'), {})
      .pipe(map((r) => this.verificationAssembler.toEntityFromResource(r)));
  }
}

export interface CardHolderFilters {
  role?: HolderRole | null;
  /** Texto en nombre o código. */
  q?: string | null;
  /** Código exacto (sin distinguir mayúsculas). */
  code?: string | null;
}

/** `/card-holders` (solo ADMIN): titulares de tarjetas. */
@Injectable({ providedIn: 'root' })
export class CardHoldersApiEndpoint extends BaseApiEndpoint<CardHolder, CardHolderResource> {
  constructor() {
    super(inject(HttpClient), 'card-holders', new CardHolderAssembler());
  }

  search(filters: CardHolderFilters = {}): Observable<CardHolder[]> {
    return this.getAll({ role: filters.role, q: filters.q?.trim(), code: filters.code?.trim() });
  }

  findByCode(code: string): Observable<CardHolder | null> {
    return this.search({ code }).pipe(map((found) => found[0] ?? null));
  }
}
