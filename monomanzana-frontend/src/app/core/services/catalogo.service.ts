import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { CatalogoPublicoResponse } from '../models/catalogo.models';

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // GET /api/catalogo/publico
  getCatalogoPublico(): Observable<CatalogoPublicoResponse> {
    return this.http.get<CatalogoPublicoResponse>(`${this.api}/catalogo/publico`);
  }
}
