import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type { Categoria } from '../models/producto.models';

export interface CategoriaPayload {
  nombre: string;
  descripcion: string;
}

export type ListadoCategorias = ApiResponse<Categoria[]> & { total?: number };

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/categorias`;

  listar(activo?: boolean): Observable<ListadoCategorias> {
    const params = activo === undefined
      ? new HttpParams()
      : new HttpParams().set('activo', String(activo));
    return this.http.get<ListadoCategorias>(this.url, { params });
  }

  crear(data: CategoriaPayload): Observable<ApiResponse<Categoria>> {
    return this.http.post<ApiResponse<Categoria>>(this.url, data);
  }

  editar(id: number, data: CategoriaPayload): Observable<ApiResponse<Categoria>> {
    return this.http.put<ApiResponse<Categoria>>(`${this.url}/${id}`, data);
  }

  cambiarEstado(id: number, activo: boolean): Observable<ApiResponse<Categoria>> {
    return this.http.patch<ApiResponse<Categoria>>(`${this.url}/${id}/estado`, { activo });
  }
}
