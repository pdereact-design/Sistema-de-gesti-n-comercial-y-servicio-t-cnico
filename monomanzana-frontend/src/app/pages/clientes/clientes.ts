import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ClientesService } from '../../core/services/clientes.service';
import { AuthService } from '../../core/services/auth.service';
import { VentasService } from '../../core/services/ventas.service';
import { ServicioService } from '../../core/services/servicio.service';
import type { Venta, VentaDetalle } from '../../core/models/venta.models';
import type { OrdenServicio } from '../../core/models/servicio.models';
import type { Cliente, ClientePayload } from '../../core/models/cliente.models';

type EstadoFiltro = '' | 'true' | 'false';
type ModoModal = 'crear' | 'editar' | null;

@Component({
  selector: 'app-clientes',
  imports: [CommonModule, FormsModule],
  templateUrl: './clientes.html',
  styleUrl: './clientes.scss',
})
export class Clientes implements OnInit {
  private readonly servicio = inject(ClientesService);
  private readonly auth = inject(AuthService);
  private readonly ventasService = inject(VentasService);
  private readonly servicioTecnico = inject(ServicioService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly cambiandoId = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly aviso = signal('');
  protected readonly modal = signal<ModoModal>(null);
  protected readonly busqueda = signal('');
  protected readonly filtroEstado = signal<EstadoFiltro>('');
  protected readonly clienteHistorial = signal<Cliente | null>(null);
  protected readonly ventasCliente = signal<Venta[]>([]);
  protected readonly ordenesCliente = signal<OrdenServicio[]>([]);
  protected readonly cargandoHistorial = signal(false);
  protected readonly errorHistorial = signal('');
  protected readonly detalleVenta = signal<VentaDetalle | null>(null);
  protected readonly cargandoDetalleId = signal<number | null>(null);

  protected readonly puedeEditar = computed(() => this.auth.tieneRol('admin', 'ventas'));
  protected readonly puedeCambiarEstado = computed(() => this.auth.tieneRol('admin'));

  protected form: ClientePayload = this.formularioVacio();
  private editandoId: number | null = null;

  protected readonly clientesFiltrados = computed(() => {
    const q = this.normalizar(this.busqueda());
    const estado = this.filtroEstado();
    return this.clientes().filter(cliente => {
      if (estado !== '' && cliente.activo !== (estado === 'true')) return false;
      if (!q) return true;
      const texto = [
        cliente.nombre, cliente.apellido, cliente.cedula,
        cliente.telefono, cliente.email, cliente.direccion,
      ].filter(Boolean).join(' ');
      return this.normalizar(texto).includes(q);
    });
  });

  protected readonly totalActivos = computed(() => this.clientes().filter(c => c.activo).length);
  protected readonly totalInactivos = computed(() => this.clientes().filter(c => !c.activo).length);

  protected readonly cantidadCompras = computed(() =>
    this.ventasCliente().filter(venta => venta.estado === 'completada').length
  );

  protected readonly totalComprado = computed(() =>
    this.ventasCliente()
      .filter(venta => venta.estado === 'completada')
      .reduce((total, venta) => total + Number(venta.total || 0), 0)
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: respuesta => {
        this.clientes.set(respuesta.data ?? []);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(err.error?.message ?? 'No se pudieron cargar los clientes.');
        this.cargando.set(false);
      },
    });
  }

  protected abrirCrear(): void {
    if (!this.puedeEditar()) return;
    this.form = this.formularioVacio();
    this.editandoId = null;
    this.modal.set('crear');
    this.error.set('');
  }

  protected abrirEditar(cliente: Cliente): void {
    if (!this.puedeEditar()) return;
    this.editandoId = cliente.id;
    this.form = {
      nombre: cliente.nombre,
      apellido: cliente.apellido,
      cedula: cliente.cedula ?? '',
      email: cliente.email ?? '',
      telefono: cliente.telefono ?? '',
      direccion: cliente.direccion ?? '',
    };
    this.modal.set('editar');
    this.error.set('');
  }

  protected cerrarModal(): void {
    if (!this.guardando()) this.modal.set(null);
  }

  protected guardar(): void {
    if (!this.puedeEditar() || this.guardando()) return;

    const payload: ClientePayload = {
      nombre: this.form.nombre.trim(),
      apellido: this.form.apellido.trim(),
      cedula: this.form.cedula.trim(),
      email: this.form.email.trim(),
      telefono: this.form.telefono.trim(),
      direccion: this.form.direccion.trim(),
    };

    if (!payload.nombre || !payload.apellido) {
      this.error.set('El nombre y el apellido son obligatorios.');
      return;
    }
    if (!payload.cedula && !payload.telefono) {
      this.error.set('Ingresa al menos un documento o un teléfono para identificar al cliente.');
      return;
    }
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      this.error.set('Ingresa un correo electrónico válido.');
      return;
    }

    this.guardando.set(true);
    const peticion = this.editandoId === null
      ? this.servicio.crear(payload)
      : this.servicio.editar(this.editandoId, payload);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: respuesta => {
        this.guardando.set(false);
        this.modal.set(null);
        this.aviso.set(respuesta.message ?? 'Cliente guardado correctamente.');
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.error.set(err.error?.message ?? 'No se pudo guardar el cliente.');
      },
    });
  }

  protected cambiarEstado(cliente: Cliente): void {
    if (!this.puedeCambiarEstado() || this.cambiandoId() !== null) return;
    const nuevoEstado = !cliente.activo;
    const accion = nuevoEstado ? 'activar' : 'desactivar';
    if (!window.confirm(`¿Deseas ${accion} a ${cliente.nombre} ${cliente.apellido}?`)) return;

    this.cambiandoId.set(cliente.id);
    this.error.set('');
    this.servicio.cambiarEstado(cliente.id, nuevoEstado)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => {
          this.cambiandoId.set(null);
          this.aviso.set(respuesta.message ?? 'Estado del cliente actualizado.');
          this.cargar();
        },
        error: err => {
          this.cambiandoId.set(null);
          this.error.set(err.error?.message ?? 'No se pudo actualizar el estado del cliente.');
        },
      });
  }

  protected verHistorial(cliente: Cliente): void {
    this.clienteHistorial.set(cliente);
    this.ventasCliente.set([]);
    this.ordenesCliente.set([]);
    this.detalleVenta.set(null);
    this.errorHistorial.set('');
    this.cargandoHistorial.set(true);

    this.ventasService.listar({ cliente_id: cliente.id, limite: 200 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => {
          this.ventasCliente.set(respuesta.data ?? []);
          this.cargandoHistorial.set(false);
        },
        error: err => {
          this.errorHistorial.set(err.error?.message ?? 'No se pudo cargar el historial de compras.');
          this.cargandoHistorial.set(false);
        },
      });

    this.servicioTecnico.listar({ cliente_id: cliente.id, limite: 200 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => this.ordenesCliente.set(respuesta.data ?? []),
        error: () => this.ordenesCliente.set([])
      });
  }

  protected cerrarHistorial(): void {
    this.clienteHistorial.set(null);
    this.ventasCliente.set([]);
    this.ordenesCliente.set([]);
    this.detalleVenta.set(null);
    this.errorHistorial.set('');
  }

  protected verDetalleCompra(venta: Venta): void {
    if (this.cargandoDetalleId() !== null) return;
    this.cargandoDetalleId.set(venta.id);
    this.errorHistorial.set('');

    this.ventasService.obtener(venta.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: respuesta => {
          this.detalleVenta.set(respuesta.data ?? null);
          this.cargandoDetalleId.set(null);
        },
        error: err => {
          this.errorHistorial.set(err.error?.message ?? 'No se pudo cargar el detalle de la compra.');
          this.cargandoDetalleId.set(null);
        },
      });
  }

  protected cerrarDetalleCompra(): void {
    this.detalleVenta.set(null);
  }

  protected formatoPrecio(valor: number | string | null | undefined): string {
    return Number(valor ?? 0).toFixed(2);
  }

  protected etiquetaEstadoServicio(estado: string): string {
    const etiquetas: Record<string, string> = {
      recibido: 'Recibido',
      diagnostico: 'Diagnóstico',
      presupuesto: 'Presupuesto',
      aprobado: 'Aprobado',
      en_reparacion: 'En reparación',
      esperando_repuesto: 'Esperando repuesto',
      revision_final: 'Revisión final',
      listo: 'Listo',
      entregado: 'Entregado',
      cancelado: 'Cancelado',
    };
    return etiquetas[estado] ?? estado;
  }

  protected formatoFechaHistorial(fecha: string): string {
    return new Date(fecha).toLocaleString('es-PE', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }

  protected limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroEstado.set('');
  }

  protected nombreCompleto(cliente: Cliente): string {
    return `${cliente.nombre} ${cliente.apellido}`.trim();
  }

  private formularioVacio(): ClientePayload {
    return { nombre: '', apellido: '', cedula: '', email: '', telefono: '', direccion: '' };
  }

  private normalizar(texto: string | null | undefined): string {
    return (texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  }
}
