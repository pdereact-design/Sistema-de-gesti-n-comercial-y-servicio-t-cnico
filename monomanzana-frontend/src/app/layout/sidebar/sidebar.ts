import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import type { Rol } from '../../core/models/auth.models';

interface MenuItem {
  label: string;
  route: string;
  lucide: string;
  roles: Rol[];
}

interface MenuGroup {
  group?: string;
  items: MenuItem[];
}

@Component({
  selector: 'app-sidebar',
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  protected readonly auth = inject(AuthService);

  private readonly menu = signal<MenuGroup[]>([
    {
      items: [
        { label: 'Dashboard', route: '/admin', lucide: 'layout-dashboard', roles: ['admin', 'ventas', 'almacen', 'tecnico'] },
        { label: 'Productos', route: '/admin/productos', lucide: 'package', roles: ['admin', 'almacen'] },
        { label: 'Categorías', route: '/admin/categorias', lucide: 'tag', roles: ['admin', 'almacen'] },
        { label: 'Modelos iPhone', route: '/admin/modelos', lucide: 'smartphone', roles: ['admin', 'almacen'] },
        { label: 'Variantes', route: '/admin/variantes', lucide: 'layers', roles: ['admin', 'almacen'] },
        // El técnico puede consultar equipos y actualizar su estado durante el servicio.
        { label: 'Inventario', route: '/admin/inventario', lucide: 'boxes', roles: ['admin', 'almacen', 'tecnico'] },
      ],
    },
    {
      group: 'Comercial',
      items: [
        { label: 'Ventas', route: '/admin/ventas', lucide: 'shopping-cart', roles: ['admin', 'ventas'] },
        { label: 'Clientes', route: '/admin/clientes', lucide: 'users', roles: ['admin', 'ventas', 'tecnico'] },
        { label: 'Caja', route: '/admin/caja', lucide: 'wallet', roles: ['admin', 'ventas'] },
      ],
    },
    {
      group: 'Administración',
      items: [
        { label: 'Reportes', route: '/admin/reportes', lucide: 'chart-column', roles: ['admin'] },
        { label: 'Usuarios', route: '/admin/usuarios', lucide: 'user-cog', roles: ['admin'] },
      ],
    },
    {
      group: 'Operaciones',
      items: [
        { label: 'Servicio Técnico', route: '/admin/servicio', lucide: 'wrench', roles: ['admin', 'ventas', 'tecnico'] },
      ],
    },
  ]);

  protected readonly menuVisible = computed(() => {
    const rol = this.auth.rol();
    if (!rol) return [];

    return this.menu()
      .map((grupo) => ({
        ...grupo,
        items: grupo.items.filter((item) => item.roles.includes(rol)),
      }))
      .filter((grupo) => grupo.items.length > 0);
  });

  protected nombreUsuario(): string {
    const usuario = this.auth.usuario();
    return [usuario?.nombre, usuario?.apellido].filter(Boolean).join(' ') || 'Usuario';
  }

  protected inicialesUsuario(): string {
    const usuario = this.auth.usuario();
    const inicialNombre = usuario?.nombre?.trim().charAt(0) ?? '';
    const inicialApellido = usuario?.apellido?.trim().charAt(0) ?? '';
    return `${inicialNombre}${inicialApellido}`.toUpperCase() || 'U';
  }

  protected etiquetaRol(): string {
    const etiquetas: Record<Rol, string> = {
      admin: 'Administrador',
      ventas: 'Ventas',
      almacen: 'Almacén',
      tecnico: 'Técnico',
    };

    const rol = this.auth.rol();
    return rol ? etiquetas[rol] : 'Usuario';
  }

  /* Mapa de paths SVG de Lucide (inlined para no depender del paquete en la plantilla) */
  protected readonly iconPaths: Record<string, string> = {
    'layout-dashboard': 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 5a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
    'package': 'M16.5 9.4l-9-5.19M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z',
    'tag': 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01',
    'smartphone': 'M17 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-5 17h.01',
    'layers': 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
    'boxes': 'M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42zM7 16.5l-4.74-2.85M7 16.5l5-3M7 16.5V19m5-2.5 4.03 2.42A2 2 0 0 0 18.06 19l3-1.8A2 2 0 0 0 22 15.5v-3.24a2 2 0 0 0-.97-1.71L17 8l-5 3v5.5zM17 16.5l4.74-2.85M17 16.5l-5-3M17 16.5V19M12 13.5 7.97 11.08A2 2 0 0 1 7 9.37v-1.1a2 2 0 0 1 .97-1.71l3-1.8a2 2 0 0 1 2.06 0l3 1.8A2 2 0 0 1 17 8.27v1.1a2 2 0 0 1-.97 1.71L12 13.5z',
    'shopping-cart': 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
    'users': 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    'wallet': 'M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4M20 12v4H6a2 2 0 0 0-2 2c0 1.1.9 2 2 2h14v-4M20 12H4',
    'wrench': 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
    'chart-column': 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
    'user-cog': 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm10 1v.01M18 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  };

  protected iconPath(name: string): string {
    return this.iconPaths[name] ?? '';
  }
}
