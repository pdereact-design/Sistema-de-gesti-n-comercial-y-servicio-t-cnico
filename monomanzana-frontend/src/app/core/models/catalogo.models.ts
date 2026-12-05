export type TipoCatalogo = 'iphone' | 'accesorio' | 'repuesto';
export type DisponibilidadCatalogo = 'disponible' | 'agotado';

export interface VarianteCatalogo {
  id: number;
  color: string | null;
  almacenamiento: string | null;
  condicion: 'nuevo' | 'seminuevo' | null;
  precio_venta: number | string;
  disponibilidad: DisponibilidadCatalogo;
}

export interface ProductoCatalogo {
  id: number;
  slug: string | null;
  nombre: string;
  tipo: TipoCatalogo;
  marca: string | null;
  descripcion: string | null;
  categoria: string | null;
  modelo_iphone: string | null;
  modelos_compatibles: string | null;
  variantes: VarianteCatalogo[];
}

export interface CatalogoPublicoResponse {
  success: boolean;
  total: number;
  data: ProductoCatalogo[];
}

export interface EstadoServicioPublico {
  numero_orden: string;
  estado: string;
  prioridad: string;
  fecha_estimada: string | null;
  problema_reportado: string;
  created_at: string;
  modelo_iphone: string | null;
  capacidad: string | null;
  color: string | null;
  monto_presupuesto: number | string | null;
}

export interface EstadoServicioPublicoResponse {
  success: boolean;
  total: number;
  data: EstadoServicioPublico[];
  message?: string;
}
