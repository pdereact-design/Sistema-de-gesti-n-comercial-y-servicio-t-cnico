
export type EstadoServicio =
  | 'recibido'
  | 'diagnostico'
  | 'presupuesto'
  | 'aprobado'
  | 'en_reparacion'
  | 'esperando_repuesto'
  | 'revision_final'
  | 'listo'
  | 'entregado'
  | 'cancelado';

export type PrioridadServicio =
  | 'baja'
  | 'normal'
  | 'alta'
  | 'urgente';

export type MetodoPagoServicio =
  | 'efectivo'
  | 'tarjeta'
  | 'transferencia'
  | 'mixto';

export interface OrdenServicio {
  id: number;
  numero_orden: string;
  cliente_id?: number | null;
  cliente_nombre?: string | null;
  cliente_apellido?: string | null;
  tecnico_id?: number | null;
  tecnico?: string | null;
  modelo_iphone_id?: number | null;
  modelo?: string | null;
  imei?: string | null;
  serie?: string | null;
  capacidad?: string | null;
  color?: string | null;
  condicion_entrada?: string | null;
  problema_reportado: string;
  diagnostico?: string | null;
  trabajo_realizado?: string | null;
  costo_repuestos: number | string;
  costo_mano_obra: number | string;
  monto_presupuesto?: number | string | null;
  total: number | string;
  estado: EstadoServicio;
  prioridad: PrioridadServicio;
  fecha_estimada?: string | null;
  observaciones?: string | null;
  cobrado?: boolean;
  metodo_pago?: MetodoPagoServicio | null;
  monto_efectivo?: number | string;
  monto_tarjeta?: number | string;
  monto_transferencia?: number | string;
  created_at: string;
  updated_at?: string;
}

export interface RepuestoServicio {
  id: number;
  variante_id: number;
  sku: string;
  producto: string;
  cantidad: number;
  precio_unitario: number | string;
  subtotal: number | string;
}

export interface OrdenServicioDetalle extends OrdenServicio {
  recibido_por?: number;
  recibido_por_nombre?: string;
  repuestos: RepuestoServicio[];
}

export interface CrearOrdenServicioPayload {
  cliente_id?: number | null;
  modelo_iphone_id?: number | null;
  imei?: string;
  serie?: string;
  capacidad?: string;
  color?: string;
  condicion_entrada?: string;
  problema_reportado: string;
  prioridad?: PrioridadServicio;
  fecha_estimada?: string | null;
  tecnico_id?: number | null;
  observaciones?: string;
}

export interface DiagnosticoServicioPayload {
  diagnostico?: string;
  trabajo_realizado?: string;
  costo_mano_obra?: number;
  presupuesto?: number;
  observaciones?: string;
}

export interface AgregarRepuestoServicioPayload {
  variante_id: number;
  cantidad: number;
}

export interface CobrarServicioPayload {
  metodo_pago: MetodoPagoServicio;
  monto_efectivo?: number;
  monto_tarjeta?: number;
  monto_transferencia?: number;
}

export interface FiltrosServicio {
  estado?: EstadoServicio | '';
  prioridad?: PrioridadServicio | '';
  tecnico_id?: number;
  cliente_id?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  limite?: number;
}

export interface RespuestaOrdenesServicio {
  success: boolean;
  total?: number;
  data?: OrdenServicio[];
  message?: string;
}
