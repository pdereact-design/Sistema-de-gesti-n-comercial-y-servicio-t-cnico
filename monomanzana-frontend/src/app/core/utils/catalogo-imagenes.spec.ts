import { describe, expect, it } from 'vitest';

import { imagenProductoCatalogo, imagenesProductoCatalogo } from './catalogo-imagenes';

describe('imágenes del catálogo de repuestos', () => {
  it.each([
    ['pantalla-iphone-11', '/catalogo/repuestos/pantalla-iphone-11.svg'],
    ['bateria-iphone-12', '/catalogo/repuestos/bateria-iphone-12.svg'],
    ['conector-de-carga-iphone-13', '/catalogo/repuestos/conector-carga-iphone-13.svg'],
  ])('resuelve la imagen de %s por slug, aunque cambie el ID', (slug, imagen) => {
    const producto = { id: 9876, slug };

    expect(imagenProductoCatalogo(producto)).toBe(imagen);
    expect(imagenesProductoCatalogo(producto)).toEqual([imagen]);
  });
});

describe('imágenes del catálogo de productos', () => {
  it('usa el slug del producto aunque el ID de la base de datos cambie', () => {
    const producto = { id: 9876, slug: 'iphone-15-pro' };

    expect(imagenProductoCatalogo(producto)).toBe('/catalogo/productos/iphone-15-pro/01.png');
    expect(imagenesProductoCatalogo(producto)).toEqual([
      '/catalogo/productos/iphone-15-pro/01.png',
      '/catalogo/productos/iphone-15-pro/02.png',
      '/catalogo/productos/iphone-15-pro/03.png',
    ]);
  });
});
