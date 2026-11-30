import { CardHolder } from '../domain/model/card-holder.entity';
import { CardHolderResource } from './card-holder.resource';

export class CardHolderAssembler {
  toEntityFromResource(r: CardHolderResource): CardHolder {
    return new CardHolder({ ...r, program: r.program ?? '', enrollmentStatus: r.enrollmentStatus ?? null });
  }
}
