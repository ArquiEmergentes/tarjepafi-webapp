import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { CursorPage } from '../../shared/infrastructure/cursor-page';
import { AccessDecision, AccessRecord, AccessRecordProps } from '../domain/model/access-record.entity';
import { WorkShift, WorkShiftProps } from '../domain/model/work-shift.entity';

export type AccessRecordResource = Omit<AccessRecordProps, 'cursor'> & { cursor: string | number };
export type WorkShiftResource = WorkShiftProps;

export class AccessRecordAssembler {
  toEntityFromResource(r: AccessRecordResource): AccessRecord {
    return new AccessRecord({
      ...r,
      cursor: String(r.cursor ?? ''),
      credentialId: r.credentialId ?? null,
      cardHolderId: r.cardHolderId ?? null,
      denialReason: r.denialReason ?? 'NONE',
    });
  }
}

export class WorkShiftAssembler {
  toEntityFromResource(r: WorkShiftResource): WorkShift {
    return new WorkShift({ ...r, exitAt: r.exitAt ?? null, workedMinutes: r.workedMinutes ?? null });
  }
}

export interface AccessRecordFilters {
  decision?: AccessDecision | null;
  spaceId?: string | null;
  cardHolderId?: string | null;
}

/** `GET /access-records` (solo ADMIN): lista por cursor, del más reciente al más antiguo. */
@Injectable({ providedIn: 'root' })
export class AccessRecordsApiEndpoint extends BaseApiEndpoint<AccessRecord, AccessRecordResource> {
  constructor() {
    super(inject(HttpClient), 'access-records', new AccessRecordAssembler());
  }

  page(after: string | null, filters: AccessRecordFilters = {}, limit = 200): Observable<CursorPage<AccessRecord>> {
    return this.getPage({ after, limit, decision: filters.decision, spaceId: filters.spaceId, cardHolderId: filters.cardHolderId });
  }
}

export interface WorkShiftFilters {
  cardHolderId?: string | null;
  status?: 'OPEN' | 'CLOSED' | null;
  /** `yyyy-MM-dd`. */
  date?: string | null;
}

/** `GET /work-shifts` (solo ADMIN): jornadas del personal, de la más reciente a la más antigua. */
@Injectable({ providedIn: 'root' })
export class WorkShiftsApiEndpoint extends BaseApiEndpoint<WorkShift, WorkShiftResource> {
  constructor() {
    super(inject(HttpClient), 'work-shifts', new WorkShiftAssembler());
  }

  search(filters: WorkShiftFilters = {}): Observable<WorkShift[]> {
    return this.getAll({ cardHolderId: filters.cardHolderId, status: filters.status, date: filters.date });
  }
}
