import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.getToken();

  const request = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      // Token expirado o inválido → cerrar sesión y avisar en el login.
      // Se excluye /auth/login: su 401 son credenciales inválidas, no sesión.
      if (error.status === 401 && !req.url.includes('/auth/login')) {
        auth.avisarSesion(
          error.error?.message ?? 'Tu sesión expiró. Inicia sesión nuevamente.',
        );
        // Solo redirigir al login si está en la zona administrativa;
        // en el catálogo público basta con limpiar la sesión.
        auth.logout(router.url.startsWith('/admin'));
      }
      return throwError(() => error);
    })
  );
};
