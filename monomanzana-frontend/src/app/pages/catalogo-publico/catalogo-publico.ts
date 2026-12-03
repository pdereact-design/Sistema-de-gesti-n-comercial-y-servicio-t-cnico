import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CatalogoMarco } from './catalogo-marco/catalogo-marco';
import { CatalogoImagen } from './catalogo-imagen/catalogo-imagen';
import { IMAGENES_SECCIONES, imagenProductoCatalogo } from '../../core/utils/catalogo-imagenes';

import { CatalogoService } from '../../core/services/catalogo.service';
import type {
  ProductoCatalogo,
  TipoCatalogo,
  VarianteCatalogo,
} from '../../core/models/catalogo.models';
import { environment } from '../../../environments/environment';
import { enlaceCompraWhatsApp, variantePredeterminada } from '../../core/utils/catalogo-publico.utils';

type FiltroCatalogo = 'todos' | TipoCatalogo;

@Component({
  selector: 'app-catalogo-publico',
  imports: [CommonModule, FormsModule, RouterLink, CatalogoMarco, CatalogoImagen],
  templateUrl: './catalogo-publico.html',
  styleUrl: './catalogo-publico.scss',
})
export class CatalogoPublico {
  private readonly catalogoService = inject(CatalogoService);
  private readonly numeroWhatsApp = environment.whatsappNumber;
  protected readonly whatsappConfigurado = computed(
    () => this.numeroWhatsApp.replace(/\D/g, '').length >= 8,
  );

  protected readonly imagenProducto = (productoId: number, varianteId?: number | null): string | null =>
    imagenProductoCatalogo(productoId, varianteId);
  protected readonly imagenSeccion = (clave: keyof typeof IMAGENES_SECCIONES) => IMAGENES_SECCIONES[clave];
  protected readonly currentYear = new Date().getFullYear();
  protected readonly productos = signal<ProductoCatalogo[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly busqueda = signal('');
  protected readonly filtro = signal<FiltroCatalogo>('todos');
  protected readonly variantesElegidas = signal<Record<number, number>>({});

  protected readonly productosFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLocaleLowerCase();
    const tipo = this.filtro();

    return this.productos().filter((producto) => {
      const coincideTipo = tipo === 'todos' || producto.tipo === tipo;
      const texto = [
        producto.nombre,
        producto.marca,
        producto.descripcion,
        producto.categoria,
        producto.modelo_iphone,
        producto.modelos_compatibles,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase();

      return coincideTipo && (!termino || texto.includes(termino));
    });
  });

  protected readonly productosDestacados = computed(() => this.productosFiltrados().slice(0, 10));

  constructor() {
    this.cargarCatalogo();
  }

  protected cargarCatalogo(): void {
    this.cargando.set(true);
    this.error.set('');

    this.catalogoService.getCatalogoPublico().subscribe({
      next: (respuesta) => {
        if (!respuesta.success || !Array.isArray(respuesta.data)) {
          this.error.set('No se pudo interpretar la información del catálogo.');
          this.productos.set([]);
          this.cargando.set(false);
          return;
        }

        this.productos.set(respuesta.data);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(
          'No pudimos cargar los productos. Verifica que el servidor esté funcionando e inténtalo nuevamente.',
        );
        this.cargando.set(false);
      },
    });
  }

  protected cambiarFiltro(filtro: FiltroCatalogo): void {
    this.filtro.set(filtro);
  }

  protected varianteSeleccionada(producto: ProductoCatalogo): VarianteCatalogo | null {
    if (!producto.variantes.length) return null;

    const idElegido = this.variantesElegidas()[producto.id];
    return producto.variantes.find((variante) => variante.id === idElegido)
      ?? variantePredeterminada(producto);
  }

  protected seleccionarVariante(productoId: number, varianteId: number): void {
    this.variantesElegidas.update((actuales) => ({
      ...actuales,
      [productoId]: varianteId,
    }));
  }

  protected precio(valor: number | string): string {
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
    }).format(Number(valor) || 0);
  }

  protected nombreTipo(tipo: TipoCatalogo): string {
    return tipo === 'iphone' ? 'iPhone' : 'Accesorio';
  }

  protected nombreCondicion(condicion: VarianteCatalogo['condicion']): string {
    if (condicion === 'nuevo') return 'Nuevo';
    if (condicion === 'seminuevo') return 'Seminuevo';
    return '';
  }

  protected descripcionVariante(variante: VarianteCatalogo): string {
    return [
      variante.color,
      variante.almacenamiento,
      this.nombreCondicion(variante.condicion),
    ].filter((valor): valor is string => Boolean(valor)).join(' · ');
  }

  protected etiquetaDisponibilidad(variante: VarianteCatalogo | null): string {
    return variante?.disponibilidad === 'disponible' ? 'Disponible' : 'Agotado';
  }

  protected enlaceCompra(producto: ProductoCatalogo): string | null {
    return enlaceCompraWhatsApp(this.numeroWhatsApp, producto, this.varianteSeleccionada(producto));
  }

  protected enlaceWhatsApp(
    producto?: ProductoCatalogo | null,
    variante?: VarianteCatalogo | null,
  ): string | null {
    const numero = this.numeroWhatsApp.replace(/\D/g, '');
    if (numero.length < 8) return null;

    let mensaje = 'Hola, quisiera información sobre los productos de MonoManzana.';
    if (producto) {
      const detalles = [
        producto.nombre,
        variante?.color,
        variante?.almacenamiento,
        this.nombreCondicion(variante?.condicion ?? null),
      ].filter(Boolean);
      mensaje = `Hola, estoy interesado en ${detalles.join(' - ')}. ¿Podrían brindarme más información sobre su disponibilidad?`;
    }

    return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
  }
}
