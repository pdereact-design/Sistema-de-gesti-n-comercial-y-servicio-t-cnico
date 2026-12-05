import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { AuditoriaResponse } from '../models/auditoria.models';

export interface FiltrosAuditoria {
  tabla?: string;
  registro_id?: number;
  accion?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  limite?: number;
}

@Injectable({ providedIn: 'root' })
export class AuditoriaService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // GET /api/auditoria — solo administradores
  listar(filtros: FiltrosAuditoria = {}): Observable<AuditoriaResponse> {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor !== undefined && valor !== null && valor !== '') {
        params = params.set(clave, String(valor));
      }
    }
    return this.http.get<AuditoriaResponse>(`${this.api}/auditoria`, { params });
  }
}
