import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { VentasService } from '../../core/services/ventas.service';
import { InventarioService } from '../../core/services/inventario.service';
import { CajaService } from '../../core/services/caja.service';
import { VariantesService } from '../../core/services/variantes.service';
import { ClientesService } from '../../core/services/clientes.service';
import { ProductosService } from '../../core/services/productos.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import { AuthService } from '../../core/services/auth.service';
import type { StockInventario, UnidadFisica } from '../../core/models/inventario.models';
import type { MetodoPagoVenta, CrearVentaPayload, Venta, VentaDetalle } from '../../core/models/venta.models';
import type { Cliente } from '../../core/models/cliente.models';
import type { Producto } from '../../core/models/producto.models';
import type { UsuarioSistema } from '../../core/models/usuario.models';

interface ItemCarrito {
  variante_id: number;
  sku: string;
  producto: string;
  tipo: string;
  precio: number;
  stock: number;
  cantidad: number;
  identificador: string;
}
@Component({
  selector: 'app-ventas',
  imports: [CommonModule, FormsModule],
  templateUrl: './ventas.html',
  styleUrl: './ventas.scss',
})
export class Ventas implements OnInit {
  private readonly ventasService = inject(VentasService);
  private readonly inventarioService = inject(InventarioService);
  private readonly cajaService = inject(CajaService);
  private readonly variantesService = inject(VariantesService);
  private readonly clientesService = inject(ClientesService);
  private readonly productosService = inject(ProductosService);
  private readonly usuariosService = inject(UsuariosService);
  protected readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly ventas = signal<Venta[]>([]);
  protected readonly productos = signal<StockInventario[]>([]);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly clienteSeleccionadoId = signal<number | null>(null);
  protected readonly busquedaCliente = signal('');
  protected readonly unidades = signal<UnidadFisica[]>([]);
  protected readonly carrito = signal<ItemCarrito[]>([]);
  protected readonly sesionAbierta = signal(false);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly busqueda = signal('');
  protected readonly mostrarFormulario = signal(false);
  protected readonly detalle = signal<VentaDetalle | null>(null);
  protected readonly metodoPago = signal<MetodoPagoVenta>('efectivo');
  protected readonly descuentoGlobal = signal(0);
  protected readonly montoEfectivo = signal(0);
  protected readonly montoTarjeta = signal(0);
  protected readonly montoTransferencia = signal(0);
  protected readonly observaciones = signal('');
  protected readonly motivoAnulacion = signal('');
  protected readonly ventaAAnular = signal<Venta | null>(null);
  protected filtroEstado: '' | 'completada' | 'anulada' = '';
  protected filtroMetodo: '' | MetodoPagoVenta = '';
  protected filtroProductoId = '';
  protected filtroUsuarioId = '';
  protected filtroFechaDesde = '';
  protected filtroFechaHasta = '';
  protected readonly catalogoProductos = signal<Producto[]>([]);
  protected readonly usuarios = signal<UsuarioSistema[]>([]);
  protected readonly esAdmin = computed(() => this.auth.tieneRol('admin'));

  protected readonly clientesFiltrados = computed(() => {
    const q = this.normalizarTexto(this.busquedaCliente());

    return this.clientes().filter(cliente => {
      const texto = this.normalizarTexto([
        cliente.nombre,
        cliente.apellido,
        cliente.cedula,
        cliente.telefono,
        cliente.email
      ].filter(Boolean).join(' '));

      return !q || texto.includes(q);
    });
  });

  protected readonly clienteSeleccionado = computed(() =>
    this.clientes().find(cliente => cliente.id === this.clienteSeleccionadoId()) ?? null
  );

  protected readonly productosFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.productos().filter(p =>
      !q || `${p.producto} ${p.sku} ${p.tipo}`.toLowerCase().includes(q)
    );
  });
  protected readonly subtotal = computed(() =>
    this.carrito().reduce((sum, item) => sum + item.precio * item.cantidad, 0)
  );
  protected readonly total = computed(() =>
    Math.max(0, this.subtotal() - Math.max(0, Number(this.descuentoGlobal() || 0)))
  );

  ngOnInit(): void {
    this.cargarVentas();
    this.cargarProductos();
    this.comprobarCaja();
    this.cargarClientes();
    this.cargarOpcionesFiltro();
  }

  private cargarOpcionesFiltro(): void {
    this.productosService.getProductos({})
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => this.catalogoProductos.set(respuesta.data ?? []),
        error: () => this.catalogoProductos.set([])
      });

    if (this.esAdmin()) {
      this.usuariosService.listar()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: respuesta => this.usuarios.set(respuesta.data ?? []),
          error: () => this.usuarios.set([])
        });
    }
  }

  private cargarClientes(): void {
    this.clientesService.listarActivos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => this.clientes.set(respuesta.data ?? []),
        error: e => this.error.set(this.mensajeError(e, 'No se pudieron cargar los clientes activos.'))
      });
  }

  protected seleccionarCliente(id: string | number): void {
    this.clienteSeleccionadoId.set(id === '' ? null : Number(id));
  }

  protected cargarVentas(): void {
    this.cargando.set(true);
    this.ventasService.listar({
      estado: this.filtroEstado || undefined,
      metodo_pago: this.filtroMetodo || undefined,
      producto_id: this.filtroProductoId ? Number(this.filtroProductoId) : undefined,
      usuario_id: this.esAdmin() && this.filtroUsuarioId ? Number(this.filtroUsuarioId) : undefined,
      fecha_desde: this.filtroFechaDesde || undefined,
      fecha_hasta: this.filtroFechaHasta || undefined,
      limite: 100
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => { this.ventas.set(r.data ?? []); this.cargando.set(false); },
        error: e => { this.error.set(this.mensajeError(e, 'No se pudieron cargar las ventas.')); this.cargando.set(false); }
      });
  }

  protected aplicarFiltro(): void { this.cargarVentas(); }

  private cargarProductos(): void {
    this.inventarioService.listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => this.productos.set((r.data ?? []).filter(p => Number(p.stock) > 0)),
        error: e => this.error.set(this.mensajeError(e, 'No se pudo consultar el inventario.'))
      });
  }

  private comprobarCaja(): void {
    this.cajaService.obtenerSesionActiva()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => this.sesionAbierta.set(!!r.data),
        error: e => this.sesionAbierta.set(false)
      });
  }

  protected abrirNuevaVenta(): void {
    this.error.set('');
    this.exito.set('');
    this.carrito.set([]);
    this.clienteSeleccionadoId.set(null);
    this.busquedaCliente.set('');
    this.descuentoGlobal.set(0);
    this.metodoPago.set('efectivo');
    this.montoEfectivo.set(0);
    this.montoTarjeta.set(0);
    this.montoTransferencia.set(0);
    this.observaciones.set('');
    this.mostrarFormulario.set(true);
    this.comprobarCaja();
  }

  protected stockRestante(producto: StockInventario): number {
    const agregado = this.carrito()
      .filter(item => item.variante_id === producto.variante_id)
      .reduce((total, item) => total + item.cantidad, 0);
    return Math.max(0, Number(producto.stock) - agregado);
  }

  protected agregarProducto(producto: StockInventario): void {
    if (this.stockRestante(producto) <= 0) {
      this.error.set(producto.tipo === 'iphone'
        ? 'Ya agregaste todas las unidades iPhone disponibles de esta variante.'
        : 'Ya alcanzaste el stock disponible de esta variante.');
      return;
    }
    this.error.set('');
    this.variantesService.listar(producto.producto_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => {
          const variante = (respuesta.data ?? []).find(v => v.id === producto.variante_id);
          if (!variante) { this.error.set('No se encontró la variante seleccionada.'); return; }
          const precio = Number(variante.precio_venta);
          if (!Number.isFinite(precio) || precio <= 0) { this.error.set('La variante no tiene un precio de venta válido.'); return; }
          this.agregarConPrecio(producto, precio);
        },
        error: e => this.error.set(this.mensajeError(e, 'No se pudo consultar el precio de la variante.'))
      });
  }

  private agregarConPrecio(producto: StockInventario, precio: number): void {
    if (producto.tipo === 'iphone') {
      this.inventarioService.listarUnidades({ variante_id: producto.variante_id, estado: 'disponible' })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: r => {
            const unidad = (r.data ?? []).find(u => !this.carrito().some(i => i.identificador === u.identificador));
            if (!unidad) { this.error.set('No hay unidades iPhone disponibles para esta variante.'); return; }
            this.insertarAlCarrito(producto, unidad, precio);
          },
          error: e => this.error.set(this.mensajeError(e, 'No se pudieron consultar los IMEI disponibles.'))
        });
      return;
    }
    const existente = this.carrito().find(i => i.variante_id === producto.variante_id && !i.identificador);
    if (existente) {
      if (existente.cantidad >= Number(producto.stock)) { this.error.set('La cantidad supera el stock disponible.'); return; }
      this.carrito.update(items => items.map(i => i === existente ? { ...i, cantidad: i.cantidad + 1 } : i));
      return;
    }
    this.carrito.update(items => [...items, {
      variante_id: producto.variante_id, sku: producto.sku, producto: producto.producto,
      tipo: producto.tipo, precio, stock: Number(producto.stock), cantidad: 1, identificador: ''
    }]);
  }

  private insertarAlCarrito(producto: StockInventario, unidad: UnidadFisica, precio: number): void {
    this.carrito.update(items => [...items, {
      variante_id: producto.variante_id, sku: producto.sku, producto: producto.producto,
      tipo: producto.tipo, precio, stock: 1, cantidad: 1, identificador: unidad.identificador
    }]);
    this.unidades.update(items => [...items, unidad]);
  }

  protected quitarItem(varianteId: number, identificador: string): void {
    this.carrito.update(items => items.filter(i => !(i.variante_id === varianteId && i.identificador === identificador)));
  }

  protected actualizarCantidad(item: ItemCarrito, valor: number): void {
    const cantidad = Math.max(1, Math.min(item.stock, Math.floor(Number(valor) || 1)));
    this.carrito.update(items => items.map(i => i === item ? { ...i, cantidad } : i));
  }

  protected cambiarMetodo(valor: MetodoPagoVenta): void { this.metodoPago.set(valor); }

  protected registrarVenta(): void {
    this.error.set('');
    if (!this.sesionAbierta()) { this.error.set('Debes abrir una sesión de caja antes de registrar ventas.'); return; }
    if (!this.carrito().length) { this.error.set('Agrega al menos un producto.'); return; }
    if (this.carrito().some(i => i.precio <= 0)) { this.error.set('Completa el precio de cada variante antes de continuar.'); return; }
    if (this.descuentoGlobal() < 0 || this.descuentoGlobal() > this.subtotal()) { this.error.set('El descuento global no puede superar el subtotal.'); return; }

    const payload: CrearVentaPayload = {
      cliente_id: this.clienteSeleccionadoId(),
      items: this.carrito().map(i => ({
        variante_id: i.variante_id, cantidad: i.cantidad,
        ...(i.identificador ? { identificador: i.identificador } : {})
      })),
      metodo_pago: this.metodoPago(),
      descuento_global: Number(this.descuentoGlobal()) || 0,
      observaciones: this.observaciones().trim() || undefined
    };
    if (payload.metodo_pago === 'mixto') {
      const suma = Number(this.montoEfectivo()) + Number(this.montoTarjeta()) + Number(this.montoTransferencia());
      if (Math.abs(suma - this.total()) > 0.01) { this.error.set('Los importes de pago deben sumar exactamente el total.'); return; }
      payload.monto_efectivo = Number(this.montoEfectivo());
      payload.monto_tarjeta = Number(this.montoTarjeta());
      payload.monto_transferencia = Number(this.montoTransferencia());
    }
    this.guardando.set(true);
    this.ventasService.crear(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => {
        this.guardando.set(false);
        this.mostrarFormulario.set(false);
        this.exito.set(r.message ?? 'Venta registrada correctamente.');
        this.cargarVentas();
        this.cargarProductos();
      },
      error: e => { this.guardando.set(false); this.error.set(this.mensajeError(e, 'No se pudo registrar la venta.')); }
    });
  }

  protected verDetalle(venta: Venta): void {
    this.ventasService.obtener(venta.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => this.detalle.set(r.data ?? null),
      error: e => this.error.set(this.mensajeError(e, 'No se pudo consultar el detalle.'))
    });
  }

  protected solicitarAnulacion(venta: Venta): void {
    this.ventaAAnular.set(venta);
    this.motivoAnulacion.set('');
  }

  protected confirmarAnulacion(): void {
    const venta = this.ventaAAnular();
    const motivo = this.motivoAnulacion().trim();
    if (!venta || !motivo) { this.error.set('Escribe el motivo de anulación.'); return; }
    this.ventasService.anular(venta.id, motivo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.ventaAAnular.set(null); this.exito.set(r.message ?? 'Venta anulada.'); this.cargarVentas(); this.cargarProductos(); },
      error: e => this.error.set(this.mensajeError(e, 'No se pudo anular la venta.'))
    });
  }

  protected cerrarDetalle(): void { this.detalle.set(null); }
  protected cerrarFormulario(): void { this.mostrarFormulario.set(false); }
  protected formatoPrecio(valor: number | string): string { return Number(valor || 0).toFixed(2); }
  protected montoEsMayorACero(valor: number | string | null | undefined): boolean { return Number(valor ?? 0) > 0; }
  protected formatoFecha(valor: string): string { return new Date(valor).toLocaleString('es-PE'); }
  protected nombreCliente(v: Venta): string { return [v.cliente_nombre, v.cliente_apellido].filter(Boolean).join(' ') || 'Público general'; }
  private normalizarTexto(valor: string | number | null | undefined): string {
    return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
  protected mensajeError(e: HttpErrorResponse, fallback: string): string { return e.error?.message ?? fallback; }
}
