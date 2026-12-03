import { Routes } from '@angular/router';

import { MainLayout } from './layout/main-layout/main-layout';
import { Dashboard } from './pages/dashboard/dashboard';
import { Productos } from './pages/productos/productos';
import { Categorias } from './pages/categorias/categorias';
import { Modelos } from './pages/modelos/modelos';
import { Variantes } from './pages/variantes/variantes';
import { Inventario } from './pages/inventario/inventario';
import { Caja } from './pages/caja/caja';
import { Ventas } from './pages/ventas/ventas';
import { Clientes } from './pages/clientes/clientes';
import { Login } from './pages/login/login';
import { Servicio } from './pages/servicio/servicio';
import { Reportes } from './pages/reportes/reportes';
import { Usuarios } from './pages/usuarios/usuarios';
import { CatalogoPublico } from './pages/catalogo-publico/catalogo-publico';
import { CatalogoTienda } from './pages/catalogo-publico/catalogo-tienda/catalogo-tienda';
import { CatalogoDetalle } from './pages/catalogo-publico/catalogo-detalle/catalogo-detalle';
import { CatalogoServicio } from './pages/catalogo-publico/catalogo-servicio/catalogo-servicio';

import { adminGuard, authGuard, publicGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'catalogo', component: CatalogoPublico },
  { path: 'catalogo/productos', component: CatalogoTienda },
  { path: 'catalogo/producto/:id', component: CatalogoDetalle },
  { path: 'catalogo/servicio-tecnico', component: CatalogoServicio },
  {
    path: 'login',
    component: Login,
    canActivate: [publicGuard],
  },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', component: Dashboard },
      { path: 'productos', component: Productos, canActivate: [roleGuard], data: { roles: ['admin', 'almacen'] } },
      { path: 'categorias', component: Categorias, canActivate: [roleGuard], data: { roles: ['admin', 'almacen'] } },
      { path: 'modelos', component: Modelos, canActivate: [roleGuard], data: { roles: ['admin', 'almacen'] } },
      { path: 'variantes', component: Variantes, canActivate: [roleGuard], data: { roles: ['admin', 'almacen'] } },
      { path: 'inventario', component: Inventario, canActivate: [roleGuard], data: { roles: ['admin', 'almacen', 'tecnico'] } },
      { path: 'caja', component: Caja, canActivate: [roleGuard], data: { roles: ['admin', 'ventas'] } },
      { path: 'ventas', component: Ventas, canActivate: [roleGuard], data: { roles: ['admin', 'ventas'] } },
      { path: 'clientes', component: Clientes, canActivate: [roleGuard], data: { roles: ['admin', 'ventas', 'tecnico'] } },
      { path: 'servicio', component: Servicio, canActivate: [roleGuard], data: { roles: ['admin', 'ventas', 'tecnico'] } },
      { path: 'reportes', component: Reportes, canActivate: [adminGuard] },
      { path: 'usuarios', component: Usuarios, canActivate: [adminGuard] },
    ],
  },
  { path: '**', redirectTo: '' },
];
