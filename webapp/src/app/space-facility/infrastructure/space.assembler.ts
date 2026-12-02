import { Space } from '../domain/model/space.entity';
import { SpaceResource } from './space.resource';

export class SpaceAssembler {
  toEntityFromResource(r: SpaceResource): Space {
    return new Space({ ...r, allowedRoles: r.allowedRoles ?? [] });
  }
}
