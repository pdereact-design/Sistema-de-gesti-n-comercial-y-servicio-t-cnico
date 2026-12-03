import {
  IMAGENES_PRODUCTOS_GENERADAS,
  IMAGENES_SECCIONES_GENERADAS,
  IMAGENES_VARIANTES_GENERADAS,
} from './catalogo-imagenes.generated';

// Las rutas se detectan en public/catalogo al iniciar o compilar el frontend.
export const IMAGENES_SECCIONES = IMAGENES_SECCIONES_GENERADAS;

export function imagenesProductoCatalogo(id: number, varianteId?: number | null): string[] {
  const fotosVariante = varianteId == null ? undefined : IMAGENES_VARIANTES_GENERADAS[varianteId];
  const fotos = fotosVariante?.length ? fotosVariante : (IMAGENES_PRODUCTOS_GENERADAS[id] ?? []);
  return fotos.slice(0, 3);
}

// Las tarjetas del catálogo siempre muestran la primera foto del producto (1.png / 1.jpg).
// Las fotos propias de una variante se conservan para la galería del detalle.
export function imagenProductoCatalogo(id: number, _varianteId?: number | null): string | null {
  return IMAGENES_PRODUCTOS_GENERADAS[id]?.[0] ?? null;
}
