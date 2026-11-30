export type PermissionEffect = 'ALLOW' | 'DENY';

export interface CredentialPermissionProps {
  id: string;
  credentialId: string;
  spaceId: string;
  effect: PermissionEffect;
}

/**
 * Excepción de acceso de una tarjeta concreta a un espacio (US14). La regla (la excepción gana sobre los
 * roles del espacio) la aplica el backend en cada lectura.
 */
export class CredentialPermission {
  readonly id: string;
  readonly credentialId: string;
  readonly spaceId: string;
  readonly effect: PermissionEffect;

  constructor(props: CredentialPermissionProps) {
    this.id = props.id;
    this.credentialId = props.credentialId;
    this.spaceId = props.spaceId;
    this.effect = props.effect;
  }

  allows(): boolean {
    return this.effect === 'ALLOW';
  }
}
