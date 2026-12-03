export type MetodoPagoVenta = 'efectivo' | 'tarjeta' | 'transferencia' | 'mixto';
export type EstadoVenta = 'completada' | 'anulada' | 'pendiente';

export interface Venta {
  id: number;
  numero_factura: string;
  subtotal: number | string;
  descuento: number | string;
  total: number | string;
  metodo_pago: MetodoPagoVenta;
  monto_efectivo: number | string;
  monto_tarjeta: number | string;
  monto_transferencia: number | string;
  estado: EstadoVenta;
  created_at: string;
  cliente_nombre?: string | null;
  cliente_apellido?: string | null;
  vendedor?: string | null;
}

export interface DetalleVenta {
  id: number;
  variante_id: number;
  sku: string;
  producto: string;
  unidad_fisica_id?: number | null;
  imei?: string | null;
  cantidad: number;
  precio_unitario: number | string;
  descuento: number | string;
  subtotal: number | string;
}

export interface VentaDetalle extends Venta {
  detalle: DetalleVenta[];
  observaciones?: string | null;
}

export interface ItemVentaPayload {
  variante_id: number;
  cantidad: number;
  descuento?: number;
  identificador?: string;
}

export interface CrearVentaPayload {
  cliente_id?: number | null;
  items: ItemVentaPayload[];
  metodo_pago: MetodoPagoVenta;
  descuento_global?: number;
  monto_efectivo?: number;
  monto_tarjeta?: number;
  monto_transferencia?: number;
  observaciones?: string;
}
