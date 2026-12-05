import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type { CrearVentaPayload, Venta, VentaDetalle } from '../models/venta.models';

export interface FiltrosVentas {
  estado?: string;
  cliente_id?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  producto_id?: number;
  usuario_id?: number;
  metodo_pago?: string;
  limite?: number;
}

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/ventas`;

  listar(filtros: FiltrosVentas = {}): Observable<ApiResponse<Venta[]> & { total?: number }> {
    let params = new HttpParams();
    if (filtros.estado) params = params.set('estado', filtros.estado);
    if (filtros.cliente_id !== undefined) params = params.set('cliente_id', String(filtros.cliente_id));
    if (filtros.fecha_desde) params = params.set('fecha_desde', filtros.fecha_desde);
    if (filtros.fecha_hasta) params = params.set('fecha_hasta', filtros.fecha_hasta);
    if (filtros.producto_id !== undefined) params = params.set('producto_id', String(filtros.producto_id));
    if (filtros.usuario_id !== undefined) params = params.set('usuario_id', String(filtros.usuario_id));
    if (filtros.metodo_pago) params = params.set('metodo_pago', filtros.metodo_pago);
    if (filtros.limite) params = params.set('limite', String(filtros.limite));
    return this.http.get<ApiResponse<Venta[]> & { total?: number }>(this.url, { params });
  }

  obtener(id: number): Observable<ApiResponse<VentaDetalle>> {
    return this.http.get<ApiResponse<VentaDetalle>>(`${this.url}/${id}`);
  }

  crear(payload: CrearVentaPayload): Observable<ApiResponse<Venta>> {
    return this.http.post<ApiResponse<Venta>>(this.url, payload);
  }

  anular(id: number, motivo: string): Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${this.url}/${id}/anular`, { motivo });
  }
}
