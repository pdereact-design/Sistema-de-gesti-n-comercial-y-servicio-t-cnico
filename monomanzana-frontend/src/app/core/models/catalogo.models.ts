export type TipoCatalogo = 'iphone' | 'accesorio';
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
