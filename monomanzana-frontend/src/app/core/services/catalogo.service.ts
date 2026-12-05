import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { CatalogoPublicoResponse, EstadoServicioPublicoResponse } from '../models/catalogo.models';

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // GET /api/catalogo/publico
  getCatalogoPublico(): Observable<CatalogoPublicoResponse> {
    return this.http.get<CatalogoPublicoResponse>(`${this.api}/catalogo/publico`);
  }

  // GET /api/catalogo/servicio/estado — consulta pública del estado de una orden
  getEstadoServicio(filtros: { numero_orden?: string; imei?: string; serie?: string; cliente?: string }): Observable<EstadoServicioPublicoResponse> {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor && valor.trim()) params = params.set(clave, valor.trim());
    }
    return this.http.get<EstadoServicioPublicoResponse>(`${this.api}/catalogo/servicio/estado`, { params });
  }
}
