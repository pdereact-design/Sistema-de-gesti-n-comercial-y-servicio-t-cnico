import type { ApiResponse } from './auth.models';

export type TipoProducto = 'iphone' | 'repuesto' | 'accesorio';

// Lo que devuelve GET /api/productos (listado)
export interface Producto {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoProducto;
  marca: string | null;
  descripcion: string | null;
  activo: boolean;
  categoria_id: number | null;
  categoria: string | null;
  modelo_iphone_id: number | null;
  modelo_iphone: string | null;
  created_at: string;
}

// Lo que devuelve GET /api/productos/:id (incluye variantes)
export interface ProductoDetalle extends Producto {
  stock_minimo: number;
  modelos_compatibles: string | null;
  variantes: Variante[];
  updated_at: string;
}

export interface Variante {
  id: number;
  sku: string;
  color: string | null;
  almacenamiento: string | null;
  condicion: 'nuevo' | 'seminuevo' | null;
  precio_compra: number;
  precio_venta: number;
  stock_minimo: number;
  activo: boolean;
}

// Body de POST /api/productos
export interface CreateProductoPayload {
  codigo: string;
  nombre: string;
  tipo: TipoProducto;
  descripcion?: string;
  categoria_id: number;
  modelo_iphone_id?: number | null;
  marca?: string;
  stock_minimo?: number;
  modelos_compatibles?: string;
}

// Body de PUT /api/productos/:id — mismos campos que create
export type UpdateProductoPayload = CreateProductoPayload;

// Parámetros de GET /api/productos
export interface ProductosFiltros {
  buscar?: string;
  categoria_id?: number;
  tipo?: TipoProducto;
  activo?: boolean;
}

// Respuestas tipadas del backend
export type ProductosResponse = ApiResponse<Producto[]> & { total?: number };
export type ProductoResponse  = ApiResponse<ProductoDetalle>;

// ── Categorías ──────────────────────────────────────────────
export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  created_at: string;
}

export type CategoriasResponse = ApiResponse<Categoria[]> & { total?: number };

// ── Modelos iPhone ───────────────────────────────────────────
export interface ModeloIphone {
  id: number;
  nombre: string;
  anio: number | null;
  activo: boolean;
}

export type ModelosResponse = ApiResponse<ModeloIphone[]> & { total?: number };
