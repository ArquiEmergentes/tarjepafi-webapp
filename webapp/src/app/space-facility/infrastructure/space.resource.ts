import { AccessPolicy, HolderRole, SpaceProps, SpaceType } from '../domain/model/space.entity';

export type SpaceResource = SpaceProps;

/** Cuerpo de `POST /spaces`. */
export interface CreateSpaceBody {
  code: string;
  name: string;
  type: SpaceType | null;
  building: string;
  floor: number | null;
  capacity: number | null;
  accessPolicy: AccessPolicy | null;
  allowedRoles: HolderRole[];
}
