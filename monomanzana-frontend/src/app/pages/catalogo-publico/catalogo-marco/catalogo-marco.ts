import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { telefonoWhatsAppValido } from '../../../core/utils/catalogo-publico.utils';

@Component({
  selector: 'app-catalogo-marco',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './catalogo-marco.html',
  styleUrl: './catalogo-marco.scss',
})
export class CatalogoMarco {
  private readonly router = inject(Router);
  protected readonly year = new Date().getFullYear();
  protected readonly menuAbierto = signal(false);
  protected readonly busqueda = signal('');
  protected readonly whatsappUrl = (() => {
    const numero = telefonoWhatsAppValido(environment.whatsappNumber);
    const mensaje = 'Hola, quisiera información sobre los productos y servicios de MonoManzana.';
    return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}` : null;
  })();

  protected opcionActiva(opcion: 'inicio' | 'catalogo' | 'iphone' | 'accesorios' | 'repuestos' | 'servicio'): boolean {
    const ruta = this.router.url.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
    const tipo = this.router.parseUrl(this.router.url).queryParams['tipo'];

    switch (opcion) {
      case 'inicio':
        return ruta === '/';
      case 'catalogo':
        return (ruta === '/catalogo' && !tipo)
          || ruta.startsWith('/catalogo/producto/');
      case 'iphone':
        return ruta === '/catalogo' && tipo === 'iphone';
      case 'accesorios':
        return ruta === '/catalogo' && tipo === 'accesorio';
      case 'repuestos':
        return ruta === '/catalogo' && tipo === 'repuesto';
      case 'servicio':
        return ruta === '/catalogo/servicio-tecnico';
    }

    return false;
  }

  protected buscar(): void {
    const termino = this.busqueda().trim();
    this.router.navigate(['/catalogo'], { queryParams: { q: termino || null } });
    this.menuAbierto.set(false);
  }
}
