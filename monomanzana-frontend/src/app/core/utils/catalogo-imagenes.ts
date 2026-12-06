import {
  IMAGENES_PRODUCTOS_GENERADAS,
  IMAGENES_SECCIONES_GENERADAS,
  IMAGENES_VARIANTES_GENERADAS,
} from './catalogo-imagenes.generated';
import type { ProductoCatalogo } from '../models/catalogo.models';

// Las rutas se detectan en public/catalogo al iniciar o compilar el frontend.
export const IMAGENES_SECCIONES = IMAGENES_SECCIONES_GENERADAS;

const IMAGENES_REPUESTOS_POR_SLUG: Record<string, readonly string[]> = {
  'pantalla-iphone-11': ['/catalogo/repuestos/pantalla-iphone-11.svg'],
  'bateria-iphone-12': ['/catalogo/repuestos/bateria-iphone-12.svg'],
  'conector-de-carga-iphone-13': ['/catalogo/repuestos/conector-carga-iphone-13.svg'],
};

export function imagenesProductoCatalogo(producto: Pick<ProductoCatalogo, 'slug'>, varianteId?: number | null): string[] {
  const fotosVariante = varianteId == null ? undefined : IMAGENES_VARIANTES_GENERADAS[varianteId];
  const fotos = fotosVariante?.length
    ? fotosVariante
    : IMAGENES_PRODUCTOS_GENERADAS[producto.slug ?? ''] ?? IMAGENES_REPUESTOS_POR_SLUG[producto.slug ?? ''] ?? [];
  return fotos.slice(0, 3);
}

// Las tarjetas del catálogo siempre muestran la primera foto del producto (1.png / 1.jpg).
// Las fotos propias de una variante se conservan para la galería del detalle.
export function imagenProductoCatalogo(producto: Pick<ProductoCatalogo, 'slug'>, _varianteId?: number | null): string | null {
  return IMAGENES_PRODUCTOS_GENERADAS[producto.slug ?? '']?.[0]
    ?? IMAGENES_REPUESTOS_POR_SLUG[producto.slug ?? '']?.[0]
    ?? null;
}
