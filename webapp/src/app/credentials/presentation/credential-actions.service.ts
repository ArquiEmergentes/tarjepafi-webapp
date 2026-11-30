import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessageKey } from '../../shared/infrastructure/api-error';
import { DialogService } from '../../shared/presentation/services/dialog.service';
import { ToastService } from '../../shared/presentation/services/toast.service';
import { CredentialRow, CredentialsStore } from '../application/credentials.store';
import { Credential, CredentialAction } from '../domain/model/credential.entity';
import {
  CredentialActionDialog,
  CredentialActionDialogData,
  CredentialActionDialogResult,
} from './components/credential-action-dialog/credential-action-dialog';
import { LinkHolderDialog, LinkHolderDialogData } from './components/link-holder-dialog/link-holder-dialog';

/** Orquesta diálogo → llamada a la API → toast para las acciones sobre una tarjeta (lista y detalle). */
@Injectable({ providedIn: 'root' })
export class CredentialActions {
  private readonly store = inject(CredentialsStore);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);

  /** Devuelve la tarjeta actualizada si la acción se aplicó; null si se canceló o falló. */
  async run(row: CredentialRow, action: CredentialAction): Promise<Credential | null> {
    const input = await firstValueFrom(
      this.dialogs.open<CredentialActionDialog, CredentialActionDialogData, CredentialActionDialogResult>(
        CredentialActionDialog,
        {
          action,
          cardUid: row.credential.cardUid,
          holderName: row.holder?.fullName ?? null,
          isStudent: row.holder?.isStudent() ?? false,
        },
        { width: '520px' },
      ),
    );
    if (!input) return null;

    const result = await this.store.changeStatus(row.credential.id, action, input.note);
    if (result.ok) {
      this.toast.success(`credentials.actions.${action}.done`, { uid: row.credential.cardUid });
      return result.value;
    }
    this.toast.error(errorMessageKey(result.problem));
    return null;
  }

  async link(row: CredentialRow): Promise<Credential | null> {
    const updated = await firstValueFrom(
      this.dialogs.open<LinkHolderDialog, LinkHolderDialogData, Credential>(
        LinkHolderDialog,
        { credentialId: row.credential.id, cardUid: row.credential.cardUid, currentHolder: row.holder },
        { width: '560px' },
      ),
    );
    if (!updated) return null;
    this.toast.success('credentials.link.done', { uid: updated.cardUid, holder: updated.holder?.fullName ?? '' });
    return updated;
  }
}
