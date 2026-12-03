import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

// Protege rutas que requieren autenticación
export const authGuard: CanActivateFn = (_route, _state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.estaAutenticado()) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

// Redirige al dashboard si ya hay sesión activa (evita ver el login logueado)
export const publicGuard: CanActivateFn = (_route, _state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.estaAutenticado()) {
    router.navigate(['/']);
    return false;
  }

  return true;
};


// Restringe los reportes al rol administrador definido para la consulta de reportes.
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.tieneRol('admin')) {
    return true;
  }

  if (!auth.getToken()) {
    return router.createUrlTree(['/login']);
  }

  return auth.cargarPerfil().pipe(
    map((respuesta) =>
      respuesta.success && auth.tieneRol('admin')
        ? true
        : router.createUrlTree(['/']),
    ),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};


// Verifica que el usuario tenga uno de los roles permitidos para la ruta.
export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const roles = (route.data['roles'] ?? []) as string[];

  const tieneAcceso = () => roles.some((rol) => auth.tieneRol(rol));

  if (tieneAcceso()) {
    return true;
  }

  if (!auth.getToken()) {
    return router.createUrlTree(['/login']);
  }

  return auth.cargarPerfil().pipe(
    map((respuesta) =>
      respuesta.success && tieneAcceso()
        ? true
        : router.createUrlTree(['/']),
    ),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};
