import type { ApiResponse } from './auth.models';

export type CondicionVariante = 'nuevo' | 'seminuevo';

export interface VarianteProducto {
  id: number;
  sku: string;
  color: string | null;
  almacenamiento: string | null;
  condicion: CondicionVariante | null;
  precio_compra: number | string;
  precio_venta: number | string;
  stock_minimo: number;
  activo: boolean;
  created_at?: string;
}

export interface VariantePayload {
  sku: string;
  color: string | null;
  almacenamiento: string | null;
  condicion: CondicionVariante | null;
  precio_compra: number;
  precio_venta: number;
  stock_minimo: number;
}

export type VariantesResponse = ApiResponse<VarianteProducto[]> & { total?: number };
export type VarianteResponse = ApiResponse<VarianteProducto>;
