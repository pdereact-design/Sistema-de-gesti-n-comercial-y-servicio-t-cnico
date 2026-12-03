import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiResponse } from '../models/auth.models';
import type {
  CrearUsuarioPayload,
  RolesSistemaResponse,
  UsuarioPayload,
  UsuarioGuardado,
  UsuarioEstadoRespuesta,
  UsuariosResponse,
} from '../models/usuario.models';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  // GET /api/usuarios?buscar=
  listar(buscar = ''): Observable<UsuariosResponse> {
    let params = new HttpParams();
    if (buscar.trim()) params = params.set('buscar', buscar.trim());
    return this.http.get<UsuariosResponse>(this.url, { params });
  }

  // GET /api/usuarios/roles
  listarRoles(): Observable<RolesSistemaResponse> {
    return this.http.get<RolesSistemaResponse>(`${this.url}/roles`);
  }

  // POST /api/usuarios
  crear(payload: CrearUsuarioPayload): Observable<ApiResponse<UsuarioGuardado>> {
    return this.http.post<ApiResponse<UsuarioGuardado>>(this.url, payload);
  }

  // PUT /api/usuarios/:id
  editar(id: number, payload: UsuarioPayload): Observable<ApiResponse<UsuarioGuardado>> {
    return this.http.put<ApiResponse<UsuarioGuardado>>(`${this.url}/${id}`, payload);
  }

  // PATCH /api/usuarios/:id/estado
  cambiarEstado(id: number, activo: boolean): Observable<ApiResponse<UsuarioEstadoRespuesta>> {
    return this.http.patch<ApiResponse<UsuarioEstadoRespuesta>>(`${this.url}/${id}/estado`, { activo });
  }
}
