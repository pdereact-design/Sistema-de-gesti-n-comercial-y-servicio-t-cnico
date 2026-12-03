import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type { ModeloIphone, ModelosResponse } from '../models/producto.models';

export interface ModeloPayload {
  nombre: string;
  anio: number | null;
}

@Injectable({ providedIn: 'root' })
export class ModelosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/modelos`;

  // GET /api/modelos?activo=true|false
  listar(activo?: boolean): Observable<ModelosResponse> {
    let params = new HttpParams();

    if (activo !== undefined) {
      params = params.set('activo', String(activo));
    }

    return this.http.get<ModelosResponse>(this.url, { params });
  }

  // GET /api/modelos/:id
  obtenerPorId(id: number): Observable<ApiResponse<ModeloIphone>> {
    return this.http.get<ApiResponse<ModeloIphone>>(`${this.url}/${id}`);
  }

  // POST /api/modelos
  crear(data: ModeloPayload): Observable<ApiResponse<ModeloIphone>> {
    return this.http.post<ApiResponse<ModeloIphone>>(this.url, data);
  }

  // PUT /api/modelos/:id
  editar(
    id: number,
    data: ModeloPayload
  ): Observable<ApiResponse<ModeloIphone>> {
    return this.http.put<ApiResponse<ModeloIphone>>(`${this.url}/${id}`, data);
  }

  // PATCH /api/modelos/:id/estado
  cambiarEstado(
    id: number,
    activo: boolean
  ): Observable<ApiResponse<ModeloIphone>> {
    return this.http.patch<ApiResponse<ModeloIphone>>(
      `${this.url}/${id}/estado`,
      { activo }
    );
  }
}
