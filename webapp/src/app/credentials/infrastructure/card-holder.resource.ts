import { EnrollmentStatus, HolderRole } from '../domain/model/card-holder.entity';

/** `CardHolder` de la API. */
export interface CardHolderResource {
  id: string;
  code: string;
  fullName: string;
  email: string;
  role: HolderRole;
  program: string;
  enrollmentStatus: EnrollmentStatus | null;
}
