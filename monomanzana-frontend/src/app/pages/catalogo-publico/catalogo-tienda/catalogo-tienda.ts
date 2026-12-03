import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { ProductoCatalogo, TipoCatalogo, VarianteCatalogo } from '../../../core/models/catalogo.models';
import { CatalogoService } from '../../../core/services/catalogo.service';
import {
  descripcionCatalogo,
  enlaceCompraWhatsApp,
  precioCatalogo,
  variantePredeterminada,
  telefonoWhatsAppValido,
} from '../../../core/utils/catalogo-publico.utils';
import { environment } from '../../../../environments/environment';
import { CatalogoMarco } from '../catalogo-marco/catalogo-marco';
import { CatalogoImagen } from '../catalogo-imagen/catalogo-imagen';
import { imagenProductoCatalogo } from '../../../core/utils/catalogo-imagenes';

type FiltroTienda = 'todos' | TipoCatalogo;

@Component({
  selector: 'app-catalogo-tienda',
  imports: [CommonModule, FormsModule, RouterLink, CatalogoMarco, CatalogoImagen],
  templateUrl: './catalogo-tienda.html',
  styleUrl: '../catalogo-paginas.scss',
})
export class CatalogoTienda {
  private readonly service = inject(CatalogoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly whatsapp = environment.whatsappNumber;

  protected readonly imagenProducto = (productoId: number, varianteId?: number | null): string | null =>
    imagenProductoCatalogo(productoId, varianteId);
  protected readonly year = new Date().getFullYear();
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly productos = signal<ProductoCatalogo[]>([]);
  protected readonly busqueda = signal('');
  protected readonly filtro = signal<FiltroTienda>('todos');
  protected readonly elegidas = signal<Record<number, number>>({});
  protected readonly whatsappConfigurado = Boolean(telefonoWhatsAppValido(this.whatsapp));

  protected readonly filtrados = computed(() => {
    const termino = this.busqueda().trim().toLocaleLowerCase('es-PE');
    const filtro = this.filtro();
    return this.productos().filter((producto) => {
      const coincideCategoria = filtro === 'todos' || producto.tipo === filtro;
      const texto = [
        producto.nombre, producto.descripcion, producto.marca,
        producto.modelo_iphone, producto.categoria, producto.modelos_compatibles,
      ].filter(Boolean).join(' ').toLocaleLowerCase('es-PE');
      return coincideCategoria && (!termino || texto.includes(termino));
    });
  });

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((parametros) => {
        const tipo = parametros.get('tipo');
        this.filtro.set(tipo === 'iphone' || tipo === 'accesorio' ? tipo : 'todos');
        this.busqueda.set(parametros.get('q') ?? '');
      });
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.getCatalogoPublico()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          if (!respuesta.success || !Array.isArray(respuesta.data)) {
            this.error.set('No se pudo interpretar la información del catálogo.');
            this.productos.set([]);
          } else {
            this.productos.set(respuesta.data);
          }
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudo cargar el catálogo. Comprueba que el backend esté encendido.');
          this.cargando.set(false);
        },
      });
  }

  protected elegirFiltro(tipo: FiltroTienda): void {
    this.router.navigate(['/catalogo/productos'], {
      queryParams: { tipo: tipo === 'todos' ? null : tipo, q: this.busqueda() || null },
    });
  }

  protected variante(producto: ProductoCatalogo): VarianteCatalogo | null {
    const elegida = this.elegidas()[producto.id];
    return producto.variantes.find((item) => item.id === elegida)
      ?? variantePredeterminada(producto);
  }

  protected elegirVariante(productoId: number, varianteId: number): void {
    this.elegidas.update((actual) => ({ ...actual, [productoId]: Number(varianteId) }));
  }

  protected comprar(producto: ProductoCatalogo): string | null {
    return enlaceCompraWhatsApp(this.whatsapp, producto, this.variante(producto));
  }

  protected precio = precioCatalogo;
  protected descripcion = descripcionCatalogo;
}
