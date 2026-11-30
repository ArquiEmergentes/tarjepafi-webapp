import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CursorPage } from '../../shared/infrastructure/cursor-page';
import { AccessRecord } from '../domain/model/access-record.entity';
import { AccessRecordFilters, AccessRecordsApiEndpoint } from '../infrastructure/facility-api-endpoints';

/** Registros de acceso (A6) para polling por cursor: la primera página y luego solo lo nuevo. */
@Injectable({ providedIn: 'root' })
export class AccessRecordsQuery {
  private readonly api = inject(AccessRecordsApiEndpoint);

  page(after: string | null, filters: AccessRecordFilters = {}): Observable<CursorPage<AccessRecord>> {
    return this.api.page(after, filters);
  }
}
