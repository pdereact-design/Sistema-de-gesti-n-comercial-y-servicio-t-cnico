import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap, catchError, throwError } from 'rxjs';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  LoginCredentials,
  LoginResponse,
  UsuarioAuth,
  CambiarPasswordPayload,
  ApiResponse,
} from '../models/auth.models';

const TOKEN_KEY = 'mm_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  // Estado reactivo del usuario autenticado
  private readonly _usuario = signal<UsuarioAuth | null>(null);

  readonly usuario = this._usuario.asReadonly();
  readonly estaAutenticado = computed(() => this._usuario() !== null);
  readonly rol = computed(() => this._usuario()?.rol ?? null);

  constructor() {
    // Restaurar sesión al recargar si hay token válido
    if (this.getToken()) {
      this.cargarPerfil().subscribe({ error: () => this.limpiarSesion() });
    }
  }

  // POST /api/auth/login
  login(credenciales: LoginCredentials): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, credenciales)
      .pipe(
        tap((res) => {
          localStorage.setItem(TOKEN_KEY, res.token);
          this._usuario.set(res.usuario);
        }),
        catchError((err) =>
          throwError(() => new Error(err.error?.message ?? 'Error al iniciar sesión'))
        )
      );
  }

  // GET /api/auth/me
  cargarPerfil(): Observable<ApiResponse<UsuarioAuth>> {
    return this.http
      .get<ApiResponse<UsuarioAuth>>(`${environment.apiUrl}/auth/me`)
      .pipe(
        tap((res) => {
          if (res.success && res.data) {
            this._usuario.set(res.data);
          }
        }),
        catchError((err) =>
          throwError(() => new Error(err.error?.message ?? 'No se pudo cargar el perfil'))
        )
      );
  }

  // POST /api/auth/cambiar-password
  cambiarPassword(payload: CambiarPasswordPayload): Observable<ApiResponse> {
    return this.http
      .post<ApiResponse>(`${environment.apiUrl}/auth/cambiar-password`, payload)
      .pipe(
        catchError((err) =>
          throwError(() => new Error(err.error?.message ?? 'Error al cambiar la contraseña'))
        )
      );
  }

  logout(): void {
    this.limpiarSesion();
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  tieneRol(...roles: string[]): boolean {
    const r = this.rol();
    return r !== null && roles.includes(r);
  }

  private limpiarSesion(): void {
    localStorage.removeItem(TOKEN_KEY);
    this._usuario.set(null);
  }
}
