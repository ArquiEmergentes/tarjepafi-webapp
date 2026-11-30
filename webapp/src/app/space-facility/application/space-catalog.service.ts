import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { Space } from '../domain/model/space.entity';
import { SpacesApiEndpoint } from '../infrastructure/spaces-api-endpoint';

/** Catálogo de espacios compartido por los contextos que solo guardan el `spaceId`. */
@Injectable({ providedIn: 'root' })
export class SpaceCatalog {
  private readonly api = inject(SpacesApiEndpoint);
  private readonly items = signal<Space[]>([]);

  readonly spaces = this.items.asReadonly();
  readonly byId = computed(() => new Map(this.items().map((s) => [s.id, s])));

  /** `GET /spaces` (cualquier usuario con sesión), ordenado por código para mostrarlo. */
  load(): Observable<Space[]> {
    return this.api.getAll().pipe(
      map((list) => [...list].sort((a, b) => a.code.localeCompare(b.code))),
      tap((list) => this.items.set(list)),
    );
  }

  /** Refleja un espacio que devolvió la API tras crearlo o cambiarlo. */
  upsert(space: Space): void {
    this.items.update((list) =>
      [...list.filter((s) => s.id !== space.id), space].sort((a, b) => a.code.localeCompare(b.code)),
    );
  }
}
