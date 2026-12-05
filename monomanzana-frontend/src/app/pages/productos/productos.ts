
import {
  Component,
  signal,
  inject,
  computed,
  OnInit,
  DestroyRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  EMPTY,
  catchError,
  debounceTime,
  distinctUntilChanged,
  Subject,
  switchMap,
  tap
} from 'rxjs';

import { ProductosService } from '../../core/services/productos.service';
import { AuthService } from '../../core/services/auth.service';

import type {
  Producto,
  Categoria,
  ModeloIphone,
  TipoProducto,
  CreateProductoPayload
} from '../../core/models/producto.models';

type Modal = 'crear' | 'editar' | null;

@Component({
  selector: 'app-productos',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './productos.html',
  styleUrl: './productos.scss'
})
export class Productos implements OnInit {

  private readonly svc = inject(ProductosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly busqueda$ = new Subject<string>();

  // ESTADO GENERAL
  protected readonly productos = signal<Producto[]>([]);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly modelos = signal<ModeloIphone[]>([]);

  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  // ESTADO DEL MODAL
  protected readonly modal = signal<Modal>(null);
  protected readonly guardando = signal(false);
  protected readonly errorModal = signal('');
  protected readonly skuCargando = signal(false);

  // GENERACIÓN AUTOMÁTICA DE SKU
  private productosParaSku: Producto[] = [];
  private skuRequestVersion = 0;

  // FILTROS
  protected filtroTexto = '';
  protected filtroTipo = '';
  protected filtroCategoria = '';
  protected filtroActivo = '';

  // FORMULARIO
  protected form = this.formVacio();
  protected readonly modelosCompatiblesSeleccionados = signal<string[]>([]);

  protected productoEditandoId: number | null = null;

  // PERMISOS
  protected readonly puedeEditar = computed(() =>
    this.auth.tieneRol('admin', 'almacen')
  );

  protected readonly tipos: TipoProducto[] = [
    'iphone',
    'repuesto',
    'accesorio'
  ];

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargarProductos();

    this.busqueda$
      .pipe(
        debounceTime(350),
        distinctUntilChanged(),
        tap(() => {
          this.cargando.set(true);
          this.error.set('');
        }),
        switchMap(texto =>
          this.svc.getProductos(this.buildFiltros(texto)).pipe(
            catchError(err => {
              this.error.set(err.error?.message ?? 'Error al buscar productos.');
              this.cargando.set(false);
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: res => {
          this.productos.set(res.data ?? []);
          this.cargando.set(false);
        },
        error: err => {
          this.error.set(err.error?.message ?? 'Error al buscar productos.');
          this.cargando.set(false);
        }
      });
  }

  // CARGAR CATEGORÍAS Y MODELOS
  private cargarCatalogos(): void {

    this.svc.getCategorias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.categorias.set(res.data ?? []);
          this.actualizarCodigoAutomatico();
        }
      });

    this.svc.getModelos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.modelos.set(res.data ?? []);
        }
      });
  }

  // CARGAR PRODUCTOS
  protected cargarProductos(): void {

    this.cargando.set(true);
    this.error.set('');

    this.svc.getProductos(
      this.buildFiltros(this.filtroTexto)
    )
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe({
      next: res => {
        this.productos.set(res.data ?? []);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(
          err.error?.message ?? 'Error al cargar productos.'
        );
        this.cargando.set(false);
      }
    });
  }

  // FILTROS
  private buildFiltros(buscar: string) {
    return {
      buscar: buscar || undefined,

      tipo: (
        this.filtroTipo || undefined
      ) as TipoProducto | undefined,

      categoria_id: this.filtroCategoria
        ? Number(this.filtroCategoria)
        : undefined,

      activo: this.filtroActivo !== ''
        ? this.filtroActivo === 'true'
        : undefined
    };
  }

  protected onBusquedaChange(valor: string): void {
    this.filtroTexto = valor;
    this.busqueda$.next(valor);
  }

  protected aplicarFiltros(): void {
    this.cargarProductos();
  }

  protected limpiarFiltros(): void {
    this.filtroTexto = '';
    this.filtroTipo = '';
    this.filtroCategoria = '';
    this.filtroActivo = '';

    this.cargarProductos();
  }

  // ABRIR MODAL DE CREACIÓN
  protected abrirCrear(): void {

    this.form = this.formVacio();
    this.modelosCompatiblesSeleccionados.set([]);
    this.productoEditandoId = null;
    this.errorModal.set('');

    this.modal.set('crear');

    this.consultarProductosParaSku();
  }

  // CONSULTAR CÓDIGOS EXISTENTES
  private consultarProductosParaSku(): void {

    const version = ++this.skuRequestVersion;

    this.skuCargando.set(true);

    this.svc.getProductos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {

          if (
            version !== this.skuRequestVersion ||
            this.modal() !== 'crear'
          ) {
            return;
          }

          this.productosParaSku = res.data ?? [];

          this.skuCargando.set(false);

          this.actualizarCodigoAutomatico();
        },

        error: () => {

          if (
            version !== this.skuRequestVersion ||
            this.modal() !== 'crear'
          ) {
            return;
          }

          this.skuCargando.set(false);
          this.form.codigo = '';

          this.errorModal.set(
            'No se pudo generar el código SKU. Revisa la conexión.'
          );
        }
      });
  }

  // ABRIR MODAL DE EDICIÓN
  protected abrirEditar(p: Producto): void {

    const version = ++this.skuRequestVersion;

    this.productoEditandoId = p.id;
    this.modelosCompatiblesSeleccionados.set([]);
    this.errorModal.set('');

    this.form = {
      codigo: p.codigo,
      nombre: p.nombre,
      tipo: p.tipo,
      descripcion: p.descripcion ?? '',
      categoria_id: p.categoria_id ?? 0,
      modelo_iphone_id: p.modelo_iphone_id ?? null,
      marca: p.tipo === 'iphone' ? 'Apple' : (p.marca ?? ''),
      stock_minimo: 1,
      modelos_compatibles: ''
    };

    this.skuCargando.set(true);
    this.modal.set('editar');

    // Obtener el detalle completo del producto
    this.svc.getProductoById(p.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: res => {

          if (
            version !== this.skuRequestVersion ||
            this.modal() !== 'editar'
          ) {
            return;
          }

          const detalle = res.data;

          if (!detalle) {
            this.form.codigo = '';
            this.skuCargando.set(false);

            this.errorModal.set(
              'No se pudo obtener el detalle del producto.'
            );
            return;
          }

          this.modelosCompatiblesSeleccionados.set(this.parsearModelosCompatibles(detalle.modelos_compatibles));

          this.form = {
            codigo: detalle.codigo,
            nombre: detalle.nombre,
            tipo: detalle.tipo,

            descripcion: detalle.descripcion ?? '',

            categoria_id: detalle.categoria_id ?? 0,

            modelo_iphone_id:
              detalle.modelo_iphone_id ?? null,

            marca: detalle.tipo === 'iphone' ? 'Apple' : (detalle.marca ?? ''),

            // Conservar el valor registrado
            stock_minimo: detalle.stock_minimo ?? 1,

            modelos_compatibles:
              detalle.modelos_compatibles ?? ''
          };

          this.skuCargando.set(false);
        },

        error: err => {

          if (
            version !== this.skuRequestVersion ||
            this.modal() !== 'editar'
          ) {
            return;
          }

          this.skuCargando.set(false);

          // Evitar guardar información incompleta
          this.form.codigo = '';

          this.errorModal.set(
            err.error?.message ??
            'No se pudo consultar el producto.'
          );
        }
      });
  }

  // CERRAR MODAL
  protected cerrarModal(): void {

    if (this.guardando()) return;

    this.skuRequestVersion++;

    this.skuCargando.set(false);
    this.modal.set(null);
  }

  // CAMBIO DE TIPO
  protected onTipoChange(tipo: TipoProducto): void {

    const tipoAnterior = this.form.tipo;

    this.form.tipo = tipo;

    // Asignar Apple automáticamente a los iPhone
    if (tipo === 'iphone') {
      this.form.marca = 'Apple';
    } else if (
      tipoAnterior === 'iphone' &&
      this.form.marca === 'Apple'
    ) {
      this.form.marca = '';
    }

    if (tipo !== 'iphone') {
      this.form.modelo_iphone_id = null;
    }

    if (tipo !== 'repuesto') {
      this.form.modelos_compatibles = '';
      this.modelosCompatiblesSeleccionados.set([]);
    }

    this.actualizarCodigoAutomatico();
  }

  // CAMBIO DE NOMBRE
  protected onNombreChange(nombre: string): void {
    this.form.nombre = nombre;
    this.actualizarCodigoAutomatico();
  }

  // CAMBIO DE CATEGORÍA
  protected onCategoriaChange(
    categoriaId: string | number
  ): void {

    this.form.categoria_id =
      Number(categoriaId) || 0;

    this.actualizarCodigoAutomatico();
  }

  // GENERAR CÓDIGO SKU AUTOMÁTICO
  private actualizarCodigoAutomatico(): void {

    if (
      this.modal() !== 'crear' ||
      this.skuCargando()
    ) {
      return;
    }

    let prefijo: 'IPH' | 'REP' | 'FUN' | 'ACC';

    if (this.form.tipo === 'iphone') {

      prefijo = 'IPH';

    } else if (this.form.tipo === 'repuesto') {

      prefijo = 'REP';

    } else {

      const categoria = this.categorias()
        .find(
          item =>
            item.id === Number(this.form.categoria_id)
        )?.nombre ?? '';

      const texto = `${this.form.nombre} ${categoria}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

      prefijo = texto.includes('funda')
        ? 'FUN'
        : 'ACC';
    }

    // Buscar el número más alto del prefijo
    const patron = new RegExp(
      `^${prefijo}-(\\d+)$`,
      'i'
    );

    const mayorNumero = this.productosParaSku.reduce(
      (mayor, producto) => {

        const coincidencia =
          producto.codigo?.match(patron);

        return coincidencia
          ? Math.max(
              mayor,
              Number(coincidencia[1])
            )
          : mayor;
      },
      0
    );

    const siguienteNumero = mayorNumero + 1;

    this.form.codigo =
      `${prefijo}-${String(siguienteNumero).padStart(4, '0')}`;
  }

  protected alternarModeloCompatible(nombre: string, seleccionado: boolean): void {
    this.modelosCompatiblesSeleccionados.update(actual => {
      if (seleccionado) return actual.includes(nombre) ? actual : [...actual, nombre];
      return actual.filter(modelo => modelo !== nombre);
    });
  }

  private parsearModelosCompatibles(valor: string | null | undefined): string[] {
    if (!valor?.trim()) return [];
    try {
      const parsed: unknown = JSON.parse(valor);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
    } catch {
      // Compatibilidad con registros antiguos separados por coma.
    }
    return valor.split(',').map(item => item.trim()).filter(Boolean);
  }

  // GUARDAR PRODUCTO
  protected guardar(): void {

    this.errorModal.set('');

    if (
      this.guardando() ||
      this.skuCargando()
    ) {
      return;
    }

    if (!this.form.codigo.trim()) {
      this.errorModal.set(
        'No hay un código SKU disponible.'
      );
      return;
    }

    if (!this.form.nombre.trim()) {
      this.errorModal.set(
        'Ingresa el nombre del producto.'
      );
      return;
    }

    if (!Number(this.form.categoria_id)) {
      this.errorModal.set(
        'Selecciona una categoría.'
      );
      return;
    }

    if (
      this.form.tipo !== 'repuesto' &&
      !this.form.marca.trim()
    ) {
      this.errorModal.set(
        'Ingresa la marca del producto.'
      );
      return;
    }

    if (
      this.form.tipo === 'iphone' &&
      !this.form.modelo_iphone_id
    ) {
      this.errorModal.set(
        'Selecciona el modelo del iPhone.'
      );
      return;
    }

    if (this.form.tipo === 'repuesto' && this.modelosCompatiblesSeleccionados().length === 0) {
      this.errorModal.set('Selecciona al menos un modelo compatible para el repuesto.');
      return;
    }

    const payload: CreateProductoPayload = {

      codigo: this.form.codigo.trim(),

      nombre: this.form.nombre.trim(),

      tipo: this.form.tipo,

      categoria_id:
        Number(this.form.categoria_id),

      marca: this.form.tipo === 'iphone'
        ? 'Apple'
        : this.form.marca.trim(),

      descripcion:
        this.form.descripcion.trim(),

      modelo_iphone_id:
        this.form.tipo === 'iphone'
          ? this.form.modelo_iphone_id
          : null,

      // Campo legado requerido por el backend; el stock mínimo real
      // se configura en cada variante del producto.
      stock_minimo: Number(this.form.stock_minimo ?? 1),

      modelos_compatibles:
        this.form.tipo === 'repuesto'
          ? JSON.stringify(this.modelosCompatiblesSeleccionados())
          : ''
    };

    this.guardando.set(true);

    const request$ =
      this.modal() === 'editar' &&
      this.productoEditandoId !== null

        ? this.svc.updateProducto(
            this.productoEditandoId,
            payload
          )

        : this.svc.createProducto(payload);

    request$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: () => {

          this.guardando.set(false);
          this.modal.set(null);

          this.cargarProductos();
        },

        error: err => {

          this.guardando.set(false);

          // Si otro producto tiene el mismo SKU
          if (
            err.status === 409 &&
            this.modal() === 'crear'
          ) {

            this.errorModal.set(
              'El código SKU ya está registrado. ' +
              'Se buscará otro disponible. ' +
              'Revisa el nuevo código antes de guardar.'
            );

            this.form.codigo = '';

            this.consultarProductosParaSku();

          } else {

            this.errorModal.set(
              err.error?.message ??
              'Error al guardar el producto.'
            );
          }
        }
      });
  }

  // ACTIVAR O DESACTIVAR
  protected toggleEstado(p: Producto): void {

    this.svc.toggleEstado(p.id, !p.activo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: () => {
          this.cargarProductos();
        },

        error: err => {
          this.error.set(
            err.error?.message ??
            'Error al cambiar el estado del producto.'
          );
        }
      });
  }

  // FORMULARIO VACÍO
  private formVacio() {

    return {
      codigo: '',
      nombre: '',

      tipo: 'accesorio' as TipoProducto,

      descripcion: '',
      categoria_id: 0,

      modelo_iphone_id: null as number | null,

      marca: '',
      stock_minimo: 1,
      modelos_compatibles: ''
    };
  }

  // ETIQUETA DE TIPO
  protected labelTipo(t: string): string {

    const etiquetas: Record<string, string> = {
      iphone: 'iPhone',
      repuesto: 'Repuesto',
      accesorio: 'Accesorio'
    };

    return etiquetas[t] ?? t;
  }

  // COLOR DE TIPO
  protected colorTipo(t: string): string {

    const colores: Record<string, string> = {
      iphone: 'info',
      repuesto: 'warning',
      accesorio: 'accent'
    };

    return colores[t] ?? 'neutral';
  }
}
