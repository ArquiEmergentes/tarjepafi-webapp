import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { Space } from '../domain/model/space.entity';
import { SpaceAssembler } from './space.assembler';
import { SpaceResource } from './space.resource';

/** `GET /spaces/{id}/occupancy`: solo la entrada y la salida del campus se cuentan (`tracked: true`). */
export interface SpaceOccupancy {
  capacity: number;
  currentOccupancy: number;
  isFull: boolean;
  tracked: boolean;
}

/** `/spaces`: lectura para cualquier usuario con sesión; altas, cambios y ocupación solo ADMIN. */
@Injectable({ providedIn: 'root' })
export class SpacesApiEndpoint extends BaseApiEndpoint<Space, SpaceResource> {
  constructor() {
    super(inject(HttpClient), 'spaces', new SpaceAssembler());
  }

  occupancy(id: string): Observable<SpaceOccupancy> {
    return this.http.get<SpaceOccupancy>(this.url(id, 'occupancy'));
  }
}
