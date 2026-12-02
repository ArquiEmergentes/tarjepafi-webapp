import { UserRole, UserStatus } from '../domain/model/user.entity';

/** `user` de `POST /auth/sign-in` y `GET /auth/me` (la contraseña nunca viaja de vuelta). */
export interface UserResource {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  cardHolderId: string | null;
  fullName: string;
  createdAt: string;
  updatedAt: string;
}

/** Respuesta de `POST /auth/sign-in`. */
export interface SignInResource {
  token: string;
  user: UserResource;
}
