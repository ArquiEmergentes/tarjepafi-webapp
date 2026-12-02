import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CampusSettings } from '../../shared/domain/campus-settings';
import { CampusSettingsApi } from '../../shared/infrastructure/campus-settings-api';
import { EnrollmentVerification } from '../domain/model/enrollment-verification';
import { CredentialsApiEndpoint } from '../infrastructure/credentials-api-endpoints';
import { CredentialsStore } from './credentials.store';

/**
 * Caso de uso US15: desactivación de tarjetas por matrícula no completada. El backend decide con la fecha
 * límite y el reloj del campus; aquí se pide la vista previa y se ejecuta.
 */
@Injectable({ providedIn: 'root' })
export class EnrollmentVerificationService {
  private readonly api = inject(CredentialsApiEndpoint);
  private readonly settingsApi = inject(CampusSettingsApi);
  private readonly store = inject(CredentialsStore);

  settings(): Promise<CampusSettings> {
    return firstValueFrom(this.settingsApi.get());
  }

  /** `GET /credentials/enrollment-verification/preview`: no cambia nada. */
  preview(): Promise<EnrollmentVerification> {
    return firstValueFrom(this.api.enrollmentPreview());
  }

  /** `POST /credentials/enrollment-verification`: la ejecuta y devuelve el resumen. */
  async run(): Promise<EnrollmentVerification> {
    const result = await firstValueFrom(this.api.runEnrollmentVerification());
    for (const credential of result.deactivated) this.store.replace(credential);
    return result;
  }
}
