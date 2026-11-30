import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BaseAssembler } from './base-assembler';
import { CursorPage, mapPage } from './cursor-page';

export interface BaseResource {
  id: string;
}

export type QueryValue = string | number | boolean | null | readonly (string | number)[];
export type Query = Record<string, QueryValue | undefined>;

/** Query string sin los valores vacíos (`undefined`, `null` o ''). */
export function toHttpParams(query: Query = {}): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      for (const v of value) params = params.append(key, String(v));
    } else {
      params = params.set(key, String(value));
    }
  }
  return params;
}

export function apiUrl(path: string): string {
  return `${environment.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Endpoint de un recurso de la API REST de TarjePAFI. Cada bounded context lo extiende con su recurso,
 * su entidad y su assembler. Soporta:
 * - lista y detalle con filtros (`getAll`, `getById`);
 * - listas por cursor (`getPage`, `{ items, nextCursor }` con `after`);
 * - acciones de dominio (`action`: `POST /recurso/{id}/accion` con cuerpo opcional);
 * - altas (`post`) y `PUT` / `PATCH` / `DELETE` sobre sub-rutas, solo donde la API los tiene.
 * Los ids siempre los asigna el backend.
 */
export abstract class BaseApiEndpoint<TEntity, TResource> {
  protected readonly endpointUrl: string;

  protected constructor(
    protected readonly http: HttpClient,
    collection: string,
    protected readonly assembler: Pick<BaseAssembler<TEntity, TResource>, 'toEntityFromResource'>,
  ) {
    this.endpointUrl = apiUrl(collection);
  }

  protected toEntity = (resource: TResource): TEntity => this.assembler.toEntityFromResource(resource);

  /** `GET /recurso` con filtros. */
  getAll(query?: Query): Observable<TEntity[]> {
    return this.http
      .get<TResource[]>(this.endpointUrl, { params: toHttpParams(query) })
      .pipe(map((list) => list.map(this.toEntity)));
  }

  /** `GET /recurso/{id}`. */
  getById(id: string): Observable<TEntity> {
    return this.http.get<TResource>(this.url(id)).pipe(map(this.toEntity));
  }

  /** `GET /recurso` paginado por cursor (`after`, `limit` y filtros). */
  getPage(query: Query & { after?: string | null; limit?: number } = {}): Observable<CursorPage<TEntity>> {
    return this.http
      .get<CursorPage<TResource>>(this.endpointUrl, { params: toHttpParams(query) })
      .pipe(map((page) => mapPage(page, this.toEntity)));
  }

  /** `POST /recurso/{id}/{accion}` con cuerpo opcional; la API responde el recurso actualizado. */
  action(id: string, action: string, body: unknown = {}): Observable<TEntity> {
    return this.http.post<TResource>(this.url(id, action), body).pipe(map(this.toEntity));
  }

  /** `POST /recurso` (alta): la API asigna el id y responde el recurso creado. */
  post(body: unknown): Observable<TEntity> {
    return this.http.post<TResource>(this.endpointUrl, body).pipe(map(this.toEntity));
  }

  /** `PUT /recurso/{id}[/sub-ruta]`. */
  put(id: string, body: unknown, ...subPath: string[]): Observable<TEntity> {
    return this.http.put<TResource>(this.url(id, ...subPath), body).pipe(map(this.toEntity));
  }

  /** `PATCH /recurso/{id}[/sub-ruta]`. */
  patch(id: string, body: unknown, ...subPath: string[]): Observable<TEntity> {
    return this.http.patch<TResource>(this.url(id, ...subPath), body).pipe(map(this.toEntity));
  }

  /** `DELETE /recurso/{id}[/sub-ruta]`. */
  delete(id: string, ...subPath: string[]): Observable<void> {
    return this.http.delete<void>(this.url(id, ...subPath));
  }

  /** URL de un recurso o de una sub-ruta: `/recurso/{id}/history`. */
  protected url(...segments: string[]): string {
    return [this.endpointUrl, ...segments.map((s) => encodeURIComponent(s))].join('/');
  }

  /**
   * @deprecated Alta con el cuerpo completo de la entidad, heredada de json-server. Se elimina al migrar
   * cada contexto a las rutas de la API (fases 2 a 6); no usar en código nuevo.
   */
  create(entity: TEntity): Observable<TEntity> {
    return this.post(this.legacyResource(entity));
  }

  /** @deprecated Ver `create`. */
  update(entity: TEntity & { id: string }): Observable<TEntity> {
    return this.http.put<TResource>(this.url(entity.id), this.legacyResource(entity)).pipe(map(this.toEntity));
  }

  private legacyResource(entity: TEntity): unknown {
    const full = this.assembler as Partial<BaseAssembler<TEntity, TResource>>;
    return full.toResourceFromEntity ? full.toResourceFromEntity(entity) : entity;
  }
}
