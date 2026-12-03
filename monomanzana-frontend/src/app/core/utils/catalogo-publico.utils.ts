import type { ProductoCatalogo, VarianteCatalogo } from '../models/catalogo.models';

export function precioCatalogo(valor: number | string): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);
}

export function condicionCatalogo(condicion: VarianteCatalogo['condicion']): string {
  if (condicion === 'nuevo') return 'Nuevo';
  if (condicion === 'seminuevo') return 'Seminuevo';
  return '';
}

export function descripcionCatalogo(variante: VarianteCatalogo): string {
  return [variante.color, variante.almacenamiento, condicionCatalogo(variante.condicion)]
    .filter((valor): valor is string => Boolean(valor))
    .join(' · ');
}

export function variantePredeterminada(producto: ProductoCatalogo): VarianteCatalogo | null {
  return producto.variantes.find((variante) => variante.disponibilidad === 'disponible')
    ?? producto.variantes[0]
    ?? null;
}

export function telefonoWhatsAppValido(valor: string): string | null {
  const telefono = valor.replace(/\D/g, '');
  return /^\d{9,15}$/.test(telefono) ? telefono : null;
}

// La compra se coordina por WhatsApp; esta función no registra una venta.
export function enlaceCompraWhatsApp(
  telefono: string,
  producto: ProductoCatalogo,
  variante: VarianteCatalogo | null,
): string | null {
  const numero = telefonoWhatsAppValido(telefono);
  if (!numero || !variante || variante.disponibilidad !== 'disponible') {
    return null;
  }

  const detalle = descripcionCatalogo(variante);
  const mensaje = [
    'Hola, quiero comprar este producto de MonoManzana:',
    producto.nombre,
    detalle ? `Variante: ${detalle}` : null,
    `Precio publicado: ${precioCatalogo(variante.precio_venta)}`,
    '¿Podrían confirmar la disponibilidad y coordinar la compra?',
  ].filter(Boolean).join('\n');

  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}
