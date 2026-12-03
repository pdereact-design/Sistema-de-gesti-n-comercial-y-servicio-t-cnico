import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  VariantePayload,
  VarianteResponse,
  VariantesResponse,
} from '../models/variante.models';

@Injectable({ providedIn: 'root' })
export class VariantesService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  private ruta(productoId: number): string {
    return `${this.api}/productos/${productoId}/variantes`;
  }

  listar(productoId: number): Observable<VariantesResponse> {
    return this.http.get<VariantesResponse>(this.ruta(productoId));
  }

  crear(productoId: number, datos: VariantePayload): Observable<VarianteResponse> {
    return this.http.post<VarianteResponse>(this.ruta(productoId), datos);
  }

  editar(productoId: number, id: number, datos: VariantePayload): Observable<VarianteResponse> {
    return this.http.put<VarianteResponse>(`${this.ruta(productoId)}/${id}`, datos);
  }

  cambiarEstado(productoId: number, id: number, activo: boolean): Observable<VarianteResponse> {
    return this.http.patch<VarianteResponse>(`${this.ruta(productoId)}/${id}/estado`, { activo });
  }
}
