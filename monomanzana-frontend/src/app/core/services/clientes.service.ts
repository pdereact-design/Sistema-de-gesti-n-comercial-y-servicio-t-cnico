import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type { Cliente, ClientePayload } from '../models/cliente.models';

export type ClientesResponse = ApiResponse<Cliente[]> & { total?: number };

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/clientes`;

  listarActivos(): Observable<ClientesResponse> {
    return this.listar({ activo: true });
  }

  listar(filtros: { buscar?: string; activo?: boolean } = {}): Observable<ClientesResponse> {
    let params = new HttpParams();
    if (filtros.buscar?.trim()) params = params.set('buscar', filtros.buscar.trim());
    if (filtros.activo !== undefined) params = params.set('activo', String(filtros.activo));
    return this.http.get<ClientesResponse>(this.url, { params });
  }

  obtener(id: number): Observable<ApiResponse<Cliente>> {
    return this.http.get<ApiResponse<Cliente>>(`${this.url}/${id}`);
  }

  crear(payload: ClientePayload): Observable<ApiResponse<Cliente>> {
    return this.http.post<ApiResponse<Cliente>>(this.url, payload);
  }

  editar(id: number, payload: ClientePayload): Observable<ApiResponse<Cliente>> {
    return this.http.put<ApiResponse<Cliente>>(`${this.url}/${id}`, payload);
  }

  cambiarEstado(id: number, activo: boolean): Observable<ApiResponse<Cliente>> {
    return this.http.patch<ApiResponse<Cliente>>(`${this.url}/${id}/estado`, { activo });
  }
}
