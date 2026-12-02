import { Credential } from '../domain/model/credential.entity';
import { CredentialPermission } from '../domain/model/credential-permission.entity';
import { CredentialStatusChange } from '../domain/model/credential-status-change.entity';
import { EnrollmentVerification } from '../domain/model/enrollment-verification';
import { CardHolderAssembler } from './card-holder.assembler';
import {
  CredentialPermissionResource,
  CredentialResource,
  CredentialStatusChangeResource,
  EnrollmentVerificationResource,
} from './credential.resource';

const holders = new CardHolderAssembler();

export class CredentialAssembler {
  toEntityFromResource(r: CredentialResource): Credential {
    return new Credential({
      id: r.id,
      cardUid: r.cardUid,
      cardHolderId: r.cardHolderId ?? null,
      status: r.status,
      issuedAt: r.issuedAt,
      statusChangedAt: r.statusChangedAt,
      lastUsedAt: r.lastUsedAt ?? null,
      availableActions: r.availableActions ?? [],
      holder: r.holder ? holders.toEntityFromResource(r.holder) : null,
    });
  }
}

export class CredentialStatusChangeAssembler {
  toEntityFromResource(r: CredentialStatusChangeResource): CredentialStatusChange {
    return new CredentialStatusChange(r);
  }
}

export class CredentialPermissionAssembler {
  toEntityFromResource(r: CredentialPermissionResource): CredentialPermission {
    return new CredentialPermission(r);
  }
}

export class EnrollmentVerificationAssembler {
  private readonly credentials = new CredentialAssembler();

  toEntityFromResource(r: EnrollmentVerificationResource): EnrollmentVerification {
    return { ...r, deactivated: (r.deactivated ?? []).map((c) => this.credentials.toEntityFromResource(c)) };
  }
}
