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

  // Mensaje único que el login muestra tras una redirección (p. ej. sesión expirada)
  private readonly _avisoSesion = signal('');
  readonly avisoSesion = this._avisoSesion.asReadonly();

  avisarSesion(mensaje: string): void {
    this._avisoSesion.set(mensaje);
  }

  consumirAvisoSesion(): string {
    const aviso = this._avisoSesion();
    this._avisoSesion.set('');
    return aviso;
  }

  constructor() {
    // Restaurar sesión al recargar si hay token válido.
    // setTimeout: el interceptor JWT inyecta AuthService; lanzar la
    // petición dentro del constructor provoca dependencia circular (NG0200)
    // y el error limpia la sesión, expulsando al usuario tras recargar.
    if (this.getToken()) {
      setTimeout(() => {
        this.cargarPerfil().subscribe({ error: () => this.limpiarSesion() });
      });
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

  // GET /api/auth/me — el backend responde { success, usuario }
  cargarPerfil(): Observable<ApiResponse<UsuarioAuth> & { usuario?: UsuarioAuth }> {
    return this.http
      .get<ApiResponse<UsuarioAuth> & { usuario?: UsuarioAuth }>(`${environment.apiUrl}/auth/me`)
      .pipe(
        tap((res) => {
          const perfil = res.usuario ?? res.data;
          if (res.success && perfil) {
            this._usuario.set(perfil);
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

  logout(redirigir = true): void {
    this.limpiarSesion();
    if (redirigir) this.router.navigate(['/login']);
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
