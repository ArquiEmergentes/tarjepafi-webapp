export type SpaceType =
  | 'CLASSROOM' | 'CAMPUS_ENTRANCE' | 'CAMPUS_EXIT' | 'RESTRICTED_AREA'
  | 'LABORATORY' | 'LIBRARY' | 'MEETING_ROOM' | 'STUDY_CUBICLE' | 'EVENT_VENUE';
/** `OCCUPIED` lo pone el backend con el check-in de una reserva; con `PATCH` solo se elige AVAILABLE o MAINTENANCE. */
export type SpaceStatus = 'AVAILABLE' | 'MAINTENANCE' | 'OCCUPIED';
export type AccessPolicy = 'OPEN' | 'RESTRICTED' | 'RESERVATION_REQUIRED';
export type HolderRole = 'STUDENT' | 'TEACHER' | 'STAFF';

export const SPACE_TYPES: readonly SpaceType[] = [
  'CLASSROOM', 'LABORATORY', 'RESTRICTED_AREA', 'MEETING_ROOM', 'LIBRARY', 'STUDY_CUBICLE', 'EVENT_VENUE', 'CAMPUS_ENTRANCE', 'CAMPUS_EXIT',
];
export const ACCESS_POLICIES: readonly AccessPolicy[] = ['OPEN', 'RESTRICTED', 'RESERVATION_REQUIRED'];
export const HOLDER_ROLES: readonly HolderRole[] = ['STUDENT', 'TEACHER', 'STAFF'];

export interface SpaceProps {
  id: string;
  code: string;
  name: string;
  type: SpaceType | string;
  building: string;
  floor: number;
  capacity: number;
  status: SpaceStatus | string;
  accessPolicy: AccessPolicy | string;
  allowedRoles: HolderRole[];
}

/** Espacio del campus. Las reglas de acceso (mantenimiento, excepciones, roles, reservas) las aplica el backend. */
export class Space {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly type: SpaceType | string;
  readonly building: string;
  readonly floor: number;
  readonly capacity: number;
  readonly status: SpaceStatus | string;
  readonly accessPolicy: AccessPolicy | string;
  readonly allowedRoles: HolderRole[];

  constructor(props: SpaceProps) {
    this.id = props.id;
    this.code = props.code;
    this.name = props.name;
    this.type = props.type;
    this.building = props.building;
    this.floor = props.floor;
    this.capacity = props.capacity;
    this.status = props.status;
    this.accessPolicy = props.accessPolicy;
    this.allowedRoles = props.allowedRoles;
  }

  isInMaintenance(): boolean {
    return this.status === 'MAINTENANCE';
  }

  /** Para ordenar y preseleccionar en el formulario de reservas (la API valida si admite la reserva). */
  requiresReservation(): boolean {
    return this.accessPolicy === 'RESERVATION_REQUIRED';
  }
}
