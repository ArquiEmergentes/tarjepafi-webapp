/** Curso de una sesión, tal como lo devuelven las rutas del docente (`course` con su `section`). */
export interface CourseProps {
  id: string;
  code: string;
  name: string;
  subject: string;
  /** Sección del horario (solo en las rutas de sesiones). */
  section: string | null;
}

export class Course {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly subject: string;
  readonly section: string | null;

  constructor(props: CourseProps) {
    this.id = props.id;
    this.code = props.code;
    this.name = props.name;
    this.subject = props.subject;
    this.section = props.section;
  }
}

/** Conteos de una sesión que calcula el backend (`counts`). */
export interface AttendanceCounts {
  pending: number;
  present: number;
  late: number;
  absent: number;
  justified: number;
  /** Matriculados sin marca. */
  unmarked: number;
  total: number;
}
