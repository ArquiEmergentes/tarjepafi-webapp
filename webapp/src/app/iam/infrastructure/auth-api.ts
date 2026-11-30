import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { apiUrl } from '../../shared/infrastructure/base-api-endpoint';
import { User } from '../domain/model/user.entity';
import { UserAssembler } from './user.assembler';
import { SignInResource, UserResource } from './user.resource';

export interface SignInResponse {
  token: string;
  user: User;
}

/** IAM de la API: `POST /auth/sign-in` (público) y `GET /auth/me`. No hay refresh ni logout. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly assembler = new UserAssembler();

  signIn(email: string, password: string): Observable<SignInResponse> {
    return this.http
      .post<SignInResource>(apiUrl('/auth/sign-in'), { email, password })
      .pipe(map((r) => ({ token: r.token, user: this.assembler.toEntityFromResource(r.user) })));
  }

  me(): Observable<User> {
    return this.http.get<UserResource>(apiUrl('/auth/me')).pipe(map((r) => this.assembler.toEntityFromResource(r)));
  }
}
