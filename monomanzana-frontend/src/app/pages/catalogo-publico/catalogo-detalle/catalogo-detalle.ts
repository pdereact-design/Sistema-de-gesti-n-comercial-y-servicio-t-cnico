import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { ProductoCatalogo, VarianteCatalogo } from '../../../core/models/catalogo.models';
import { CatalogoService } from '../../../core/services/catalogo.service';
import {
  condicionCatalogo,
  descripcionCatalogo,
  enlaceCompraWhatsApp,
  precioCatalogo,
  variantePredeterminada,
} from '../../../core/utils/catalogo-publico.utils';
import { environment } from '../../../../environments/environment';
import { CatalogoMarco } from '../catalogo-marco/catalogo-marco';
import { CatalogoImagen } from '../catalogo-imagen/catalogo-imagen';
import { imagenesProductoCatalogo } from '../../../core/utils/catalogo-imagenes';

@Component({
  selector: 'app-catalogo-detalle',
  imports: [CommonModule, RouterLink, CatalogoMarco, CatalogoImagen],
  templateUrl: './catalogo-detalle.html',
  styleUrl: '../catalogo-paginas.scss',
})
export class CatalogoDetalle {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CatalogoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly whatsapp = environment.whatsappNumber;

  protected readonly year = new Date().getFullYear();
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly producto = signal<ProductoCatalogo | null>(null);
  protected readonly varianteId = signal<number | null>(null);
  protected readonly indiceImagen = signal(0);


  protected readonly variante = computed<VarianteCatalogo | null>(() => {
    const producto = this.producto();
    if (!producto) return null;
    const id = this.varianteId();
    return producto.variantes.find((actual) => actual.id === id)
      ?? variantePredeterminada(producto);
  });

  protected readonly imagenes = computed(() => {
    const producto = this.producto();
    return producto ? imagenesProductoCatalogo(producto, this.variante()?.id) : [];
  });

  protected readonly imagenActual = computed(() => {
    const imagenes = this.imagenes();
    return imagenes.length ? imagenes[this.indiceImagen() % imagenes.length] : null;
  });

  protected readonly especificaciones = computed(() => {
    const producto = this.producto();
    const variante = this.variante();
    if (!producto) return [];
    const filas: { etiqueta: string; valor: string }[] = [];
    const agregar = (etiqueta: string, valor: string | null | undefined) => {
      if (valor?.trim()) filas.push({ etiqueta, valor: valor.trim() });
    };
    agregar('Marca', producto.marca);
    agregar('Modelo', producto.modelo_iphone);
    agregar('Categoría', producto.categoria);
    agregar('Color', variante?.color);
    agregar('Almacenamiento', variante?.almacenamiento);
    agregar('Condición', condicionCatalogo(variante?.condicion ?? null));
    agregar('Modelos compatibles', producto.modelos_compatibles);
    return filas;
  });

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.cargar(params.get('slug') ?? ''));
  }

  private cargar(identificador: string): void {
    this.cargando.set(true);
    this.error.set('');
    this.producto.set(null);
    this.varianteId.set(null);
    this.indiceImagen.set(0);

    const idNumerico = Number(identificador);
    const esIdValido = Number.isSafeInteger(idNumerico) && idNumerico > 0;
    if (!identificador.trim() || identificador.length > 180 || (!esIdValido && !/^[a-z0-9-]+$/.test(identificador))) {
      this.error.set('El producto solicitado no es válido.');
      this.cargando.set(false);
      return;
    }

    this.service.getCatalogoPublico()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          if (!respuesta.success || !Array.isArray(respuesta.data)) {
            this.error.set('No se pudo consultar la información del producto.');
          } else {
            // Primero por slug (URL amigable); se acepta el id numérico por compatibilidad.
            const producto = respuesta.data.find((actual) => actual.slug === identificador)
              ?? (esIdValido ? respuesta.data.find((actual) => actual.id === idNumerico) : undefined);
            if (!producto) {
              this.error.set('Este producto no está disponible en el catálogo público.');
            } else {
              this.producto.set(producto);
            }
          }
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No pudimos consultar el producto. Verifica que el servidor esté funcionando e inténtalo nuevamente.');
          this.cargando.set(false);
        },
      });
  }

  protected elegirVariante(id: number): void {
    this.varianteId.set(id);
    this.indiceImagen.set(0);
  }

  protected cambiarImagen(paso: number): void {
    const cantidad = this.imagenes().length;
    if (cantidad < 2) return;
    this.indiceImagen.update((actual) => (actual + paso + cantidad) % cantidad);
  }

  protected comprar(): string | null {
    const producto = this.producto();
    return producto ? enlaceCompraWhatsApp(this.whatsapp, producto, this.variante()) : null;
  }

  protected precio = precioCatalogo;
  protected descripcion = descripcionCatalogo;
}
