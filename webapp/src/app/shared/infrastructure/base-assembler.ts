/**
 * Traduce un recurso de la API (DTO) a una entidad del dominio. Solo hay una dirección: el frontend envía
 * cuerpos de comando propios de cada ruta (acciones, altas), nunca la entidad completa.
 */
export interface BaseAssembler<TEntity, TResource> {
  toEntityFromResource(resource: TResource): TEntity;
}
