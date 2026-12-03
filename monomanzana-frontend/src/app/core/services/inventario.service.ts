import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type {
  AjusteInventarioPayload,
  AlertasInventarioResponse,
  CambiarEstadoUnidadPayload,
  EntradaCantidadPayload,
  EntradaUnidadPayload,
  InventarioDetalleResponse,
  InventarioFiltros,
  InventarioResponse,
  MovimientosFiltros,
  MovimientosInventarioResponse,
  SalidaCantidadPayload,
  SalidaUnidadPayload,
  UnidadesFiltros,
  UnidadesInventarioResponse,
} from '../models/inventario.models';

@Injectable({ providedIn: 'root' })
export class InventarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/inventario`;

  // GET /api/inventario?tipo=&buscar=
  listar(filtros: InventarioFiltros = {}): Observable<InventarioResponse> {
    let params = new HttpParams();

    if (filtros.tipo) {
      params = params.set('tipo', filtros.tipo);
    }
    if (filtros.buscar?.trim()) {
      params = params.set('buscar', filtros.buscar.trim());
    }

    return this.http.get<InventarioResponse>(this.url, { params });
  }

  // GET /api/inventario/alertas
  listarAlertas(): Observable<AlertasInventarioResponse> {
    return this.http.get<AlertasInventarioResponse>(`${this.url}/alertas`);
  }

  // GET /api/inventario/movimientos?variante_id=&tipo=&limite=
  listarMovimientos(
    filtros: MovimientosFiltros = {},
  ): Observable<MovimientosInventarioResponse> {
    let params = new HttpParams();

    if (filtros.variante_id) {
      params = params.set('variante_id', String(filtros.variante_id));
    }
    if (filtros.tipo) {
      params = params.set('tipo', filtros.tipo);
    }
    if (filtros.limite) {
      params = params.set('limite', String(filtros.limite));
    }

    return this.http.get<MovimientosInventarioResponse>(
      `${this.url}/movimientos`,
      { params },
    );
  }

  // GET /api/inventario/unidades?variante_id=&estado=&buscar=
  listarUnidades(
    filtros: UnidadesFiltros = {},
  ): Observable<UnidadesInventarioResponse> {
    let params = new HttpParams();

    if (filtros.variante_id) {
      params = params.set('variante_id', String(filtros.variante_id));
    }
    if (filtros.estado) {
      params = params.set('estado', filtros.estado);
    }
    if (filtros.buscar?.trim()) {
      params = params.set('buscar', filtros.buscar.trim());
    }

    return this.http.get<UnidadesInventarioResponse>(
      `${this.url}/unidades`,
      { params },
    );
  }

  // GET /api/inventario/:varianteId
  obtenerPorVariante(varianteId: number): Observable<InventarioDetalleResponse> {
    return this.http.get<InventarioDetalleResponse>(
      `${this.url}/${varianteId}`,
    );
  }

  // POST /api/inventario/entrada - iPhone individual
  registrarEntradaUnidad(
    payload: EntradaUnidadPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.url}/entrada`,
      payload,
    );
  }

  // POST /api/inventario/entrada - repuestos y accesorios por cantidad
  registrarEntradaCantidad(
    payload: EntradaCantidadPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.url}/entrada`,
      payload,
    );
  }

  // POST /api/inventario/salida - iPhone por identificador
  registrarSalidaUnidad(
    payload: SalidaUnidadPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.url}/salida`,
      payload,
    );
  }

  // POST /api/inventario/salida - repuestos y accesorios por cantidad
  registrarSalidaCantidad(
    payload: SalidaCantidadPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.url}/salida`,
      payload,
    );
  }

  // POST /api/inventario/ajuste - solo repuestos y accesorios
  ajustar(
    payload: AjusteInventarioPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.post<ApiResponse<Record<string, unknown>>>(
      `${this.url}/ajuste`,
      payload,
    );
  }

  // PATCH /api/inventario/unidades/:id/estado
  cambiarEstadoUnidad(
    id: number,
    payload: CambiarEstadoUnidadPayload,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.patch<ApiResponse<Record<string, unknown>>>(
      `${this.url}/unidades/${id}/estado`,
      payload,
    );
  }

  // PATCH /api/inventario/unidades/:id/imei
  actualizarImeiUnidad(
    id: number,
    identificador: string,
  ): Observable<ApiResponse<Record<string, unknown>>> {
    return this.http.patch<ApiResponse<Record<string, unknown>>>(
      `${this.url}/unidades/${id}/imei`,
      { identificador },
    );
  }
}
