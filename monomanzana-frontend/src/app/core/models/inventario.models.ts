import type { ApiResponse } from './auth.models';
import type { TipoProducto } from './producto.models';

export type TipoMovimiento = 'entrada' | 'salida' | 'ajuste';

export type EstadoUnidad =
  | 'disponible'
  | 'vendido'
  | 'en_servicio'
  | 'dado_de_baja';

export interface StockInventario {
  variante_id: number;
  sku: string;
  producto: string;
  tipo: TipoProducto;
  stock: number | string;
  stock_minimo: number | string;
  producto_id: number;
}

export interface AlertaInventario {
  variante_id: number;
  sku: string;
  producto: string;
  tipo: TipoProducto;
  stock_actual: number | string;
  stock_minimo: number | string;
  faltante: number | string;
}

export interface UnidadFisica {
  id: number;
  variante_id: number;
  sku: string;
  producto: string;
  tipo_identificador: string;
  identificador: string;
  estado: EstadoUnidad;
  precio_compra: number | string | null;
  created_at: string;
  updated_at: string;
}

export interface MovimientoInventario {
  id: number;
  variante_id: number;
  sku: string | null;
  producto_id: number;
  producto: string;
  tipo: TipoMovimiento;
  cantidad: number | string;
  motivo: string | null;
  unidad_fisica_id: number | null;
  usuario_nombre: string | null;
  created_at: string;
}

export interface InventarioDetalle {
  variante_id: number;
  sku: string;
  producto: string;
  tipo: TipoProducto;
  stock_actual: number | string;
  stock_minimo: number | string;
  alerta: boolean;
}

export interface InventarioFiltros {
  tipo?: TipoProducto;
  buscar?: string;
}

export interface UnidadesFiltros {
  variante_id?: number;
  estado?: EstadoUnidad;
  buscar?: string;
}

export interface MovimientosFiltros {
  variante_id?: number;
  tipo?: TipoMovimiento;
  limite?: number;
}

export interface EntradaUnidadPayload {
  variante_id: number;
  tipo_identificador: 'imei';
  identificador: string;
  precio_compra?: number | null;
  motivo?: string;
}

export interface EntradaCantidadPayload {
  variante_id: number;
  cantidad: number;
  motivo?: string;
}

export interface SalidaUnidadPayload {
  variante_id: number;
  identificador: string;
  motivo?: string;
}

export interface SalidaCantidadPayload {
  variante_id: number;
  cantidad: number;
  motivo?: string;
}

export interface AjusteInventarioPayload {
  variante_id: number;
  cantidad_real: number;
  motivo?: string;
}

export interface CambiarEstadoUnidadPayload {
  estado: EstadoUnidad;
  motivo?: string;
}

export type InventarioResponse = ApiResponse<StockInventario[]> & { total?: number };
export type AlertasInventarioResponse = ApiResponse<AlertaInventario[]> & { total?: number };
export type UnidadesInventarioResponse = ApiResponse<UnidadFisica[]> & { total?: number };
export type MovimientosInventarioResponse = ApiResponse<MovimientoInventario[]> & { total?: number };
export type InventarioDetalleResponse = ApiResponse<InventarioDetalle>;
