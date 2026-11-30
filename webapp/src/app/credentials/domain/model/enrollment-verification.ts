import { LocalDateTime } from '../../../shared/domain/date-time';
import { Credential } from './credential.entity';

/**
 * Resultado de la verificación de matrículas (US15) que calcula el backend: en la vista previa,
 * qué tarjetas se desactivarían; al ejecutarla, cuáles se desactivaron.
 */
export interface EnrollmentVerification {
  executedAt: LocalDateTime;
  deadline: LocalDateTime;
  deadlinePassed: boolean;
  deactivated: Credential[];
  unchangedCount: number;
  failedCount: number;
}
