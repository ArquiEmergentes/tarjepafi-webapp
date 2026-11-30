import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiProblem, toApiProblem } from '../../shared/infrastructure/api-error';
import { LocalDateTime, normalizeLocalDateTime } from '../../shared/domain/date-time';
import { CampusPresences, Reservation } from '../domain/model/reservation.entity';
import { AccessPolicy, HolderRole, Space } from '../domain/model/space.entity';
import { WorkShift } from '../domain/model/work-shift.entity';
import { WorkShiftFilters, WorkShiftsApiEndpoint } from '../infrastructure/facility-api-endpoints';
import { CampusPresencesApi, ReservationsApiEndpoint } from '../infrastructure/reservations-api-endpoint';
import { CreateSpaceBody } from '../infrastructure/space.resource';
import { SpacesApiEndpoint } from '../infrastructure/spaces-api-endpoint';
import { SpaceCatalog } from './space-catalog.service';

export type FacilityResult<T> = { ok: true; value: T } | { ok: false; problem: ApiProblem };

async function run<T>(call: Observable<T>): Promise<FacilityResult<T>> {
  try {
    return { ok: true, value: await firstValueFrom(call) };
  } catch (error) {
    return { ok: false, problem: toApiProblem(error) };
  }
}

/** A8 · Espacios: alta, mantenimiento y política de acceso (US06, US12). Las validaciones las hace el backend. */
@Injectable({ providedIn: 'root' })
export class SpaceManagement {
  private readonly api = inject(SpacesApiEndpoint);
  private readonly catalog = inject(SpaceCatalog);

  async create(body: CreateSpaceBody): Promise<FacilityResult<Space>> {
    return this.reflect(await run(this.api.create({ ...body, code: body.code.trim(), name: body.name.trim(), building: body.building.trim() })));
  }

  async setStatus(id: string, status: 'AVAILABLE' | 'MAINTENANCE'): Promise<FacilityResult<Space>> {
    return this.reflect(await run(this.api.setStatus(id, status)));
  }

  async setAccessPolicy(id: string, policy: AccessPolicy, roles: HolderRole[]): Promise<FacilityResult<Space>> {
    return this.reflect(await run(this.api.setAccessPolicy(id, policy, roles)));
  }

  private reflect(result: FacilityResult<Space>): FacilityResult<Space> {
    if (result.ok) this.catalog.upsert(result.value);
    return result;
  }
}

/**
 * A9 · Reservas (US03, US28). El check-in con la tarjeta, la liberación a los 10 minutos y el cierre los hace
 * el backend; aquí se reserva para un titular, se consulta y se cancela.
 */
@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly reservationsApi = inject(ReservationsApiEndpoint);
  private readonly spacesApi = inject(SpacesApiEndpoint);

  /** Reservas en curso ahora mismo (hora del campus), en todo el campus. */
  active(): Promise<Reservation[]> {
    return firstValueFrom(this.reservationsApi.active());
  }

  activeStream() {
    return this.reservationsApi.active();
  }

  forSpace(spaceId: string, from?: LocalDateTime | null, to?: LocalDateTime | null): Promise<Reservation[]> {
    return firstValueFrom(this.spacesApi.reservationsOf(spaceId, from ? normalizeLocalDateTime(from) : null, to ? normalizeLocalDateTime(to) : null));
  }

  get(id: string): Promise<FacilityResult<Reservation>> {
    return run(this.reservationsApi.getById(id));
  }

  reserve(spaceId: string, cardHolderId: string, start: LocalDateTime, end: LocalDateTime): Promise<FacilityResult<Reservation>> {
    return run(
      this.spacesApi.reserve(spaceId, {
        cardHolderId,
        startTime: start ? normalizeLocalDateTime(start) : start,
        endTime: end ? normalizeLocalDateTime(end) : end,
      }),
    );
  }

  cancel(id: string): Promise<FacilityResult<Reservation>> {
    return run(this.reservationsApi.cancel(id));
  }
}

/** A10 · Jornadas del personal y presencias en el campus (US19, US24). Las abre y cierra el backend con la tarjeta. */
@Injectable({ providedIn: 'root' })
export class StaffAttendanceService {
  private readonly shiftsApi = inject(WorkShiftsApiEndpoint);
  private readonly presencesApi = inject(CampusPresencesApi);

  shifts(filters: WorkShiftFilters): Promise<WorkShift[]> {
    return firstValueFrom(this.shiftsApi.search(filters));
  }

  presences(cardHolderId: string, from?: LocalDateTime | null, to?: LocalDateTime | null): Promise<FacilityResult<CampusPresences>> {
    return run(this.presencesApi.of(cardHolderId, from ? normalizeLocalDateTime(from) : null, to ? normalizeLocalDateTime(to) : null));
  }
}
