export type EstadoSesionCaja = 'abierta' | 'cerrada';
export type TipoMovimientoCaja = 'ingreso' | 'egreso';
export type MedioPagoCaja = 'efectivo' | 'tarjeta' | 'transferencia';

export interface SesionCaja {
  id: number;
  usuario_id: number;
  usuario?: string;
  monto_apertura: number | string;
  monto_cierre?: number | string | null;
  monto_esperado?: number | string | null;
  monto_esperado_actual?: number | string | null;
  diferencia?: number | string | null;
  estado: EstadoSesionCaja;
  observaciones?: string | null;
  apertura_at: string;
  cierre_at?: string | null;
}

export interface MovimientoCaja {
  id: number;
  sesion_id: number;
  tipo: TipoMovimientoCaja;
  monto: number | string;
  medio_pago?: MedioPagoCaja | null;
  concepto: string;
  referencia_venta_id?: number | null;
  created_at: string;
}

export interface SesionCajaDetalle extends SesionCaja {
  usuario?: string;
  movimientos: MovimientoCaja[];
}

export interface FiltrosSesionesCaja {
  estado?: EstadoSesionCaja;
  limite?: number;
}

export interface FiltrosMovimientosCaja {
  sesion_id?: number;
  tipo?: TipoMovimientoCaja;
  medio_pago?: MedioPagoCaja;
  limite?: number;
}

export interface AbrirSesionCajaPayload {
  monto_apertura: number;
  observaciones?: string;
}

export interface RegistrarMovimientoCajaPayload {
  tipo: TipoMovimientoCaja;
  medio_pago: MedioPagoCaja;
  monto: number;
  concepto: string;
}

export interface CerrarSesionCajaPayload {
  monto_cierre: number;
  observaciones?: string;
}
