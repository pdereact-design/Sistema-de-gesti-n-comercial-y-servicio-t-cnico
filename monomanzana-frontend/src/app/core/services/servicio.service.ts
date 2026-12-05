
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';

import type {
  OrdenServicio,
  OrdenServicioDetalle,
  CrearOrdenServicioPayload,
  DiagnosticoServicioPayload,
  AgregarRepuestoServicioPayload,
  CobrarServicioPayload,
  FiltrosServicio,
  RespuestaOrdenesServicio,
  EstadoServicio,
} from '../models/servicio.models';

@Injectable({ providedIn: 'root' })
export class ServicioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/servicio`;

  listar(
    filtros: FiltrosServicio = {},
  ): Observable<RespuestaOrdenesServicio> {
    let params = new HttpParams();

    if (filtros.estado) {
      params = params.set('estado', filtros.estado);
    }

    if (filtros.prioridad) {
      params = params.set('prioridad', filtros.prioridad);
    }

    if (filtros.tecnico_id) {
      params = params.set('tecnico_id', String(filtros.tecnico_id));
    }

    if (filtros.cliente_id) {
      params = params.set('cliente_id', String(filtros.cliente_id));
    }

    if (filtros.fecha_desde) {
      params = params.set('fecha_desde', filtros.fecha_desde);
    }

    if (filtros.fecha_hasta) {
      params = params.set('fecha_hasta', filtros.fecha_hasta);
    }

    if (filtros.limite) {
      params = params.set('limite', String(filtros.limite));
    }

    return this.http.get<RespuestaOrdenesServicio>(
      this.url,
      { params },
    );
  }

  obtener(id: number): Observable<ApiResponse<OrdenServicioDetalle>> {
    return this.http.get<ApiResponse<OrdenServicioDetalle>>(
      `${this.url}/${id}`,
    );
  }

  crear(
    payload: CrearOrdenServicioPayload,
  ): Observable<ApiResponse<OrdenServicio>> {
    return this.http.post<ApiResponse<OrdenServicio>>(
      this.url,
      payload,
    );
  }

  actualizarDiagnostico(
    id: number,
    payload: DiagnosticoServicioPayload,
  ): Observable<ApiResponse<OrdenServicio>> {
    return this.http.put<ApiResponse<OrdenServicio>>(
      `${this.url}/${id}/diagnostico`,
      payload,
    );
  }

  asignarTecnico(
    id: number,
    tecnico_id: number,
  ): Observable<ApiResponse<OrdenServicio>> {
    return this.http.patch<ApiResponse<OrdenServicio>>(
      `${this.url}/${id}/tecnico`,
      { tecnico_id },
    );
  }

  cambiarEstado(
    id: number,
    estado: EstadoServicio,
  ): Observable<ApiResponse<OrdenServicio>> {
    return this.http.patch<ApiResponse<OrdenServicio>>(
      `${this.url}/${id}/estado`,
      { estado },
    );
  }

  agregarRepuesto(
    id: number,
    payload: AgregarRepuestoServicioPayload,
  ): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(
      `${this.url}/${id}/repuestos`,
      payload,
    );
  }

  cobrar(
    id: number,
    payload: CobrarServicioPayload,
  ): Observable<ApiResponse<OrdenServicio>> {
    return this.http.post<ApiResponse<OrdenServicio>>(
      `${this.url}/${id}/cobrar`,
      payload,
    );
  }

  cancelar(
    id: number,
    motivo: string,
  ): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(
      `${this.url}/${id}/cancelar`,
      { motivo },
    );
  }
}
