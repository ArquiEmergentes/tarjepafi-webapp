/**
 * Lista paginada por cursor de la API (`tap-events`, `access-records`, `data-records`, asistencia de una sesión):
 * del más reciente al más antiguo. Se pide sin `after` la primera vez y luego con el último `nextCursor`.
 */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export function mapPage<A, B>(page: CursorPage<A>, fn: (item: A) => B): CursorPage<B> {
  return { items: page.items.map(fn), nextCursor: page.nextCursor ?? null };
}
