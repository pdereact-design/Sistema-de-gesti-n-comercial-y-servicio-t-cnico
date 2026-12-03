import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProductosService } from '../../core/services/productos.service';
import { VariantesService } from '../../core/services/variantes.service';
import { AuthService } from '../../core/services/auth.service';
import type { Producto } from '../../core/models/producto.models';
import type { CondicionVariante, VariantePayload, VarianteProducto } from '../../core/models/variante.models';

type Modo = 'crear' | 'editar' | null;

@Component({
  selector: 'app-variantes',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './variantes.html',
  styleUrl: './variantes.scss',
})
export class Variantes implements OnInit {
  private readonly productosSvc = inject(ProductosService);
  private readonly variantesSvc = inject(VariantesService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly productos = signal<Producto[]>([]);
  protected readonly variantes = signal<VarianteProducto[]>([]);
  protected readonly cargandoProductos = signal(false);
  protected readonly cargandoVariantes = signal(false);
  protected readonly error = signal('');
  protected readonly errorModal = signal('');
  protected readonly aviso = signal('');
  protected readonly modal = signal<Modo>(null);
  protected readonly guardando = signal(false);
  protected readonly cambiandoId = signal<number | null>(null);
  protected readonly puedeEditar = computed(() => this.auth.tieneRol('admin', 'almacen'));

  protected productoId = 0;
  private readonly productoIdSignal = signal(0);
  protected busqueda = '';
  protected filtroEstado = '';
  private readonly busquedaSignal = signal('');
  private readonly estadoSignal = signal('');
  private varianteId: number | null = null;
  private versionConsulta = 0;

  protected form: VariantePayload = this.formVacio();

  protected readonly productoActual = computed(() =>
    this.productos().find(p => p.id === this.productoIdSignal()) ?? null
  );

  protected readonly variantesFiltradas = computed(() => {
    const texto = this.normalizar(this.busquedaSignal());
    const estado = this.estadoSignal();
    return this.variantes().filter(v => {
      if (estado && v.activo !== (estado === 'true')) return false;
      return !texto || this.normalizar(`${v.sku} ${v.color ?? ''} ${v.almacenamiento ?? ''} ${v.condicion ?? ''}`).includes(texto);
    });
  });

  protected readonly activas = computed(() => this.variantes().filter(v => v.activo).length);
  protected readonly inactivas = computed(() => this.variantes().filter(v => !v.activo).length);

  ngOnInit(): void {
    this.cargarProductos();
  }

  private cargarProductos(): void {
    this.cargandoProductos.set(true);
    this.error.set('');
    this.productosSvc.getProductos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.productos.set(res.data ?? []);
          this.cargandoProductos.set(false);
          const desdeUrl = Number(this.route.snapshot.queryParamMap.get('productoId'));
          const solicitado = this.productos().find(p => p.id === desdeUrl);
          const elegido = solicitado ?? this.productos().find(p => p.activo) ?? this.productos()[0];
          if (elegido) this.seleccionarProducto(elegido.id);
        },
        error: err => {
          this.cargandoProductos.set(false);
          this.error.set(err.error?.message ?? 'No se pudieron cargar los productos.');
        },
      });
  }

  protected seleccionarProducto(valor: string | number): void {
    this.productoId = Number(valor) || 0;
    this.productoIdSignal.set(this.productoId);
    this.variantes.set([]);
    this.error.set('');
    this.modal.set(null);
    this.busqueda = '';
    this.filtroEstado = '';
    this.busquedaSignal.set('');
    this.estadoSignal.set('');
    const version = ++this.versionConsulta;
    if (!this.productoId) return;
    this.cargandoVariantes.set(true);
    this.variantesSvc.listar(this.productoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (version !== this.versionConsulta) return;
          this.variantes.set(res.data ?? []);
          this.cargandoVariantes.set(false);
        },
        error: err => {
          if (version !== this.versionConsulta) return;
          this.cargandoVariantes.set(false);
          this.error.set(err.error?.message ?? 'No se pudieron cargar las variantes.');
        },
      });
  }

  protected recargar(): void {
    this.seleccionarProducto(this.productoId);
  }

  protected buscar(valor: string): void {
    this.busqueda = valor;
    this.busquedaSignal.set(valor);
  }

  protected filtrarEstado(valor: string): void {
    this.filtroEstado = valor;
    this.estadoSignal.set(valor);
  }

  protected limpiarFiltros(): void {
    this.buscar('');
    this.filtrarEstado('');
  }

  protected abrirCrear(): void {
    if (!this.puedeEditar() || !this.productoActual()) return;
    this.form = this.formVacio();
    this.varianteId = null;
    this.errorModal.set('');
    this.form.sku = this.generarSku();
    this.modal.set('crear');
  }

  protected abrirEditar(v: VarianteProducto): void {
    if (!this.puedeEditar()) return;
    this.varianteId = v.id;
    this.form = {
      sku: v.sku,
      color: v.color ?? null,
      almacenamiento: v.almacenamiento ?? null,
      condicion: v.condicion ?? null,
      precio_compra: Number(v.precio_compra),
      precio_venta: Number(v.precio_venta),
      stock_minimo: Number(v.stock_minimo),
    };
    this.errorModal.set('');
    this.modal.set('editar');
  }

  protected cerrarModal(): void {
    if (this.guardando()) return;
    this.modal.set(null);
  }

  private generarSku(): string {
    const base = (this.productoActual()?.codigo || 'VAR').toUpperCase();
    const patron = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-V(\\d+)$`, 'i');
    const mayor = this.variantes().reduce((n, v) => {
      const coincide = v.sku.match(patron);
      return coincide ? Math.max(n, Number(coincide[1])) : n;
    }, 0);
    return `${base}-V${String(mayor + 1).padStart(3, '0')}`;
  }

  protected guardar(): void {
    if (!this.puedeEditar() || !this.modal() || this.guardando() || !this.productoActual()) return;
    this.errorModal.set('');
    const producto = this.productoActual()!;
    const sku = this.form.sku.trim();
    const compra = Number(this.form.precio_compra);
    const venta = Number(this.form.precio_venta);
    const stock = Number(this.form.stock_minimo);
    const color = this.form.color?.trim() || null;
    const almacenamiento = this.form.almacenamiento?.trim() || null;
    const condicion = this.form.condicion || null;

    if (!sku) return void this.errorModal.set('El SKU es obligatorio.');
    if (producto.tipo === 'iphone' && (!color || !almacenamiento || !condicion)) {
      return void this.errorModal.set('Los iPhone necesitan color, almacenamiento y condición.');
    }
    if (this.form.precio_compra === null || this.form.precio_venta === null ||
        ![compra, venta].every(n => Number.isFinite(n) && n >= 0)) {
      return void this.errorModal.set('Los precios deben ser números iguales o mayores que cero.');
    }
    if (this.form.stock_minimo === null || !Number.isInteger(stock) || stock < 0) {
      return void this.errorModal.set('El stock mínimo debe ser un entero mayor o igual a cero.');
    }
    const repetido = this.variantes().some(v => v.sku.toLowerCase() === sku.toLowerCase() && v.id !== this.varianteId);
    if (repetido) return void this.errorModal.set('Ya existe una variante con ese SKU.');

    const payload: VariantePayload = {
      sku,
      color: producto.tipo === 'repuesto' ? null : color,
      almacenamiento: producto.tipo === 'iphone' ? almacenamiento : null,
      condicion: producto.tipo === 'iphone' ? (condicion as CondicionVariante) : null,
      precio_compra: compra,
      precio_venta: venta,
      stock_minimo: stock,
    };
    const req$ = this.modal() === 'editar' && this.varianteId !== null
      ? this.variantesSvc.editar(producto.id, this.varianteId, payload)
      : this.variantesSvc.crear(producto.id, payload);
    this.guardando.set(true);
    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.guardando.set(false);
        this.modal.set(null);
        this.aviso.set(res.message ?? 'Variante guardada correctamente.');
        this.recargar();
      },
      error: err => {
        this.guardando.set(false);
        this.errorModal.set(err.error?.message ?? 'No se pudo guardar la variante.');
      },
    });
  }

  protected cambiarEstado(v: VarianteProducto): void {
    if (!this.puedeEditar() || this.cambiandoId() !== null) return;
    const accion = v.activo ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Deseas ${accion} la variante ${v.sku}?`)) return;
    this.cambiandoId.set(v.id);
    this.variantesSvc.cambiarEstado(this.productoId, v.id, !v.activo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.cambiandoId.set(null);
          this.aviso.set(res.message ?? 'Estado actualizado.');
          this.recargar();
        },
        error: err => {
          this.cambiandoId.set(null);
          this.error.set(err.error?.message ?? 'No se pudo cambiar el estado.');
        },
      });
  }

  protected formatoPrecio(precio: number | string): string {
    return Number(precio).toFixed(2);
  }

  private formVacio(): VariantePayload {
    return { sku: '', color: null, almacenamiento: null, condicion: 'nuevo', precio_compra: 0, precio_venta: 0, stock_minimo: 1 };
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }
}
