import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  ProductosFiltros,
  ProductosResponse,
  ProductoResponse,
  CreateProductoPayload,
  UpdateProductoPayload,
  CategoriasResponse,
  ModelosResponse,
} from '../models/producto.models';
import type { ApiResponse } from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // GET /api/productos?buscar=&categoria_id=&tipo=&activo=
  getProductos(filtros: ProductosFiltros = {}): Observable<ProductosResponse> {
    let params = new HttpParams();
    if (filtros.buscar)       params = params.set('buscar', filtros.buscar);
    if (filtros.categoria_id) params = params.set('categoria_id', String(filtros.categoria_id));
    if (filtros.tipo)         params = params.set('tipo', filtros.tipo);
    if (filtros.activo !== undefined) params = params.set('activo', String(filtros.activo));
    return this.http.get<ProductosResponse>(`${this.api}/productos`, { params });
  }

  // GET /api/productos/:id
  getProductoById(id: number): Observable<ProductoResponse> {
    return this.http.get<ProductoResponse>(`${this.api}/productos/${id}`);
  }

  // POST /api/productos
  createProducto(payload: CreateProductoPayload): Observable<ProductoResponse> {
    return this.http.post<ProductoResponse>(`${this.api}/productos`, payload);
  }

  // PUT /api/productos/:id
  updateProducto(id: number, payload: UpdateProductoPayload): Observable<ProductoResponse> {
    return this.http.put<ProductoResponse>(`${this.api}/productos/${id}`, payload);
  }

  // PATCH /api/productos/:id/estado
  toggleEstado(id: number, activo: boolean): Observable<ApiResponse> {
    return this.http.patch<ApiResponse>(`${this.api}/productos/${id}/estado`, { activo });
  }

  // GET /api/categorias (para el selector del formulario)
  getCategorias(): Observable<CategoriasResponse> {
    return this.http.get<CategoriasResponse>(`${this.api}/categorias`);
  }

  // GET /api/modelos (para el selector del formulario, solo en tipo iphone)
  getModelos(): Observable<ModelosResponse> {
    return this.http.get<ModelosResponse>(`${this.api}/modelos`);
  }
}
