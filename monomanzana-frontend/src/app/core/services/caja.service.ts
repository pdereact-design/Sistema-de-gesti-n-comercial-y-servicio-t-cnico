import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type {
  AbrirSesionCajaPayload,
  CerrarSesionCajaPayload,
  FiltrosMovimientosCaja,
  FiltrosSesionesCaja,
  MovimientoCaja,
  RegistrarMovimientoCajaPayload,
  SesionCaja,
  SesionCajaDetalle,
} from '../models/caja.models';

@Injectable({ providedIn: 'root' })
export class CajaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/caja`;

  // GET /api/caja/sesion-activa
  obtenerSesionActiva(): Observable<ApiResponse<SesionCaja>> {
    return this.http.get<ApiResponse<SesionCaja>>(
      `${this.url}/sesion-activa`,
    );
  }

  // GET /api/caja/sesiones?estado=&limite=
  listarSesiones(
    filtros: FiltrosSesionesCaja = {},
  ): Observable<ApiResponse<SesionCaja[]>> {
    let params = new HttpParams();

    if (filtros.estado) {
      params = params.set('estado', filtros.estado);
    }
    if (filtros.limite) {
      params = params.set('limite', String(filtros.limite));
    }

    return this.http.get<ApiResponse<SesionCaja[]>>(
      `${this.url}/sesiones`,
      { params },
    );
  }

  // GET /api/caja/sesiones/:id
  obtenerSesion(id: number): Observable<ApiResponse<SesionCajaDetalle>> {
    return this.http.get<ApiResponse<SesionCajaDetalle>>(
      `${this.url}/sesiones/${id}`,
    );
  }

  // GET /api/caja/movimientos?sesion_id=&tipo=&medio_pago=&limite=
  listarMovimientos(
    filtros: FiltrosMovimientosCaja = {},
  ): Observable<ApiResponse<MovimientoCaja[]>> {
    let params = new HttpParams();

    if (filtros.sesion_id) {
      params = params.set('sesion_id', String(filtros.sesion_id));
    }
    if (filtros.tipo) {
      params = params.set('tipo', filtros.tipo);
    }
    if (filtros.medio_pago) {
      params = params.set('medio_pago', filtros.medio_pago);
    }
    if (filtros.limite) {
      params = params.set('limite', String(filtros.limite));
    }

    return this.http.get<ApiResponse<MovimientoCaja[]>>(
      `${this.url}/movimientos`,
      { params },
    );
  }

  // POST /api/caja/abrir
  abrirSesion(
    payload: AbrirSesionCajaPayload,
  ): Observable<ApiResponse<SesionCaja>> {
    return this.http.post<ApiResponse<SesionCaja>>(
      `${this.url}/abrir`,
      payload,
    );
  }

  // POST /api/caja/movimiento
  registrarMovimiento(
    payload: RegistrarMovimientoCajaPayload,
  ): Observable<ApiResponse<MovimientoCaja>> {
    return this.http.post<ApiResponse<MovimientoCaja>>(
      `${this.url}/movimiento`,
      payload,
    );
  }

  // POST /api/caja/cerrar
  cerrarSesion(
    payload: CerrarSesionCajaPayload,
  ): Observable<ApiResponse<SesionCaja>> {
    return this.http.post<ApiResponse<SesionCaja>>(
      `${this.url}/cerrar`,
      payload,
    );
  }
}
