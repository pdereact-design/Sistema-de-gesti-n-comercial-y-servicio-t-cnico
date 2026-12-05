import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import type { AuditoriaEvento } from '../../core/models/auditoria.models';
import type { AlertaInventario, StockInventario } from '../../core/models/inventario.models';
import type { EstadoServicio, OrdenServicio } from '../../core/models/servicio.models';
import type { Venta } from '../../core/models/venta.models';
import { AuthService } from '../../core/services/auth.service';
import { AuditoriaService } from '../../core/services/auditoria.service';
import { InventarioService } from '../../core/services/inventario.service';
import { ServicioService } from '../../core/services/servicio.service';
import { VentasService } from '../../core/services/ventas.service';

type TipoReporte = 'ventas' | 'stock' | 'servicios' | 'auditoria';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss',
})
export class Reportes implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly ventasService = inject(VentasService);
  private readonly inventarioService = inject(InventarioService);
  private readonly servicioService = inject(ServicioService);
  private readonly auditoriaService = inject(AuditoriaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly vista = signal<TipoReporte>('ventas');
  protected readonly sinPermiso = signal(false);

  protected readonly ventas = signal<Venta[]>([]);
  protected readonly existencias = signal<StockInventario[]>([]);
  protected readonly alertasStock = signal<AlertaInventario[]>([]);
  protected readonly serviciosPendientes = signal<OrdenServicio[]>([]);
  protected readonly eventosAuditoria = signal<AuditoriaEvento[]>([]);

  protected readonly cargandoVentas = signal(false);
  protected readonly cargandoStock = signal(false);
  protected readonly cargandoAlertas = signal(false);
  protected readonly cargandoServicios = signal(false);
  protected readonly cargandoAuditoria = signal(false);

  protected readonly errorVentas = signal('');
  protected readonly errorStock = signal('');
  protected readonly errorAlertas = signal('');
  protected readonly errorServicios = signal('');
  protected readonly errorAuditoria = signal('');

  ngOnInit(): void {
    if (!this.auth.tieneRol('admin')) {
      this.sinPermiso.set(true);
      return;
    }

    this.cargarVentas();
    this.cargarStock();
    this.cargarAlertasStock();
    this.cargarServiciosPendientes();
    this.cargarAuditoria();
  }

  protected cambiarVista(vista: TipoReporte): void {
    this.vista.set(vista);
    if (vista === 'auditoria' && this.eventosAuditoria().length === 0 && !this.cargandoAuditoria()) {
      this.cargarAuditoria();
    }
  }

  protected recargar(): void {
    if (this.sinPermiso()) return;

    this.cargarVentas();
    this.cargarStock();
    this.cargarAlertasStock();
    this.cargarServiciosPendientes();
    this.cargarAuditoria();
  }

  private cargarAuditoria(): void {
    this.cargandoAuditoria.set(true);
    this.errorAuditoria.set('');

    this.auditoriaService.listar({ limite: 200 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.eventosAuditoria.set(respuesta.data ?? []);
          this.cargandoAuditoria.set(false);
        },
        error: (error) => {
          this.errorAuditoria.set(error.error?.message ?? 'No se pudo cargar la auditoría.');
          this.cargandoAuditoria.set(false);
        },
      });
  }

  private cargarVentas(): void {
    this.cargandoVentas.set(true);
    this.errorVentas.set('');

    this.ventasService.listar({ limite: 200 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.ventas.set(respuesta.data ?? []);
          this.cargandoVentas.set(false);
        },
        error: (error) => {
          this.errorVentas.set(error.error?.message ?? 'No se pudo cargar el reporte de ventas.');
          this.cargandoVentas.set(false);
        },
      });
  }

  private cargarStock(): void {
    this.cargandoStock.set(true);
    this.errorStock.set('');

    this.inventarioService.listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.existencias.set(respuesta.data ?? []);
          this.cargandoStock.set(false);
        },
        error: (error) => {
          this.errorStock.set(error.error?.message ?? 'No se pudo cargar el reporte de stock.');
          this.cargandoStock.set(false);
        },
      });
  }

  private cargarAlertasStock(): void {
    this.cargandoAlertas.set(true);
    this.errorAlertas.set('');

    this.inventarioService.listarAlertas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.alertasStock.set(respuesta.data ?? []);
          this.cargandoAlertas.set(false);
        },
        error: (error) => {
          this.errorAlertas.set(error.error?.message ?? 'No se pudieron cargar las alertas de stock.');
          this.cargandoAlertas.set(false);
        },
      });
  }

  private cargarServiciosPendientes(): void {
    const estados: EstadoServicio[] = [
      'recibido',
      'diagnostico',
      'presupuesto',
      'aprobado',
      'en_reparacion',
      'esperando_repuesto',
      'revision_final',
      'listo',
    ];

    this.cargandoServicios.set(true);
    this.errorServicios.set('');

    forkJoin(
      estados.map((estado) => this.servicioService.listar({ estado, limite: 200 })),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuestas) => {
          const ordenes = new Map<number, OrdenServicio>();

          for (const respuesta of respuestas) {
            for (const orden of respuesta.data ?? []) {
              ordenes.set(orden.id, orden);
            }
          }

          this.serviciosPendientes.set(
            [...ordenes.values()].sort(
              (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
            ),
          );
          this.cargandoServicios.set(false);
        },
        error: (error) => {
          this.errorServicios.set(
            error.error?.message ?? 'No se pudo cargar el reporte de servicios pendientes.',
          );
          this.cargandoServicios.set(false);
        },
      });
  }

  protected moneda(valor: number | string | null | undefined): string {
    const numero = Number(valor ?? 0);
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(numero) ? numero : 0);
  }

  protected etiquetaTipo(tipo: string): string {
    const etiquetas: Record<string, string> = {
      iphone: 'iPhone',
      repuesto: 'Repuesto',
      accesorio: 'Accesorio',
    };
    return etiquetas[tipo] ?? tipo;
  }

  protected etiquetaEstadoVenta(estado: string): string {
    const etiquetas: Record<string, string> = {
      completada: 'Completada',
      anulada: 'Anulada',
      pendiente: 'Pendiente',
    };
    return etiquetas[estado] ?? estado;
  }

  protected claseEstadoVenta(estado: string): string {
    const clases: Record<string, string> = {
      completada: 'rep__badge--success',
      anulada: 'rep__badge--danger',
      pendiente: 'rep__badge--warning',
    };
    return clases[estado] ?? 'rep__badge--neutral';
  }

  protected etiquetaEstadoServicio(estado: EstadoServicio): string {
    const etiquetas: Record<EstadoServicio, string> = {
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

  protected claseEstadoServicio(estado: EstadoServicio): string {
    const clases: Partial<Record<EstadoServicio, string>> = {
      recibido: 'rep__badge--info',
      diagnostico: 'rep__badge--info',
      presupuesto: 'rep__badge--info',
      aprobado: 'rep__badge--info',
      en_reparacion: 'rep__badge--warning',
      esperando_repuesto: 'rep__badge--warning',
      revision_final: 'rep__badge--warning',
      listo: 'rep__badge--success',
    };
    return clases[estado] ?? 'rep__badge--neutral';
  }

  protected etiquetaPrioridad(prioridad: string): string {
    const etiquetas: Record<string, string> = {
      baja: 'Baja',
      normal: 'Normal',
      alta: 'Alta',
      urgente: 'Urgente',
    };
    return etiquetas[prioridad] ?? prioridad;
  }

  protected fecha(valor: string | null | undefined): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime())
      ? '—'
      : new Intl.DateTimeFormat('es-PE', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(fecha);
  }

  protected nombreCliente(nombre?: string | null, apellido?: string | null): string {
    const completo = [nombre, apellido].filter(Boolean).join(' ').trim();
    return completo || 'Sin cliente registrado';
  }

  protected nombreUsuarioAuditoria(evento: AuditoriaEvento): string {
    const nombre = [evento.nombre, evento.apellido].filter(Boolean).join(' ').trim();
    return nombre || evento.usuario_email || 'Sistema';
  }

  protected etiquetaTablaAuditoria(tabla: string): string {
    const etiquetas: Record<string, string> = {
      usuarios: 'Usuarios',
      clientes: 'Clientes',
      productos: 'Productos',
      variantes_producto: 'Variantes',
      categorias: 'Categorías',
      modelos_iphone: 'Modelos iPhone',
      ordenes_servicio: 'Órdenes de servicio',
      ventas: 'Ventas',
      sesiones_caja: 'Sesiones de caja',
      movimientos_caja: 'Movimientos de caja',
      movimientos_inventario: 'Movimientos de inventario',
      unidades_fisicas: 'Unidades físicas',
      inventario: 'Inventario',
    };
    return etiquetas[tabla] ?? tabla;
  }

  protected etiquetaAccionAuditoria(accion: string): string {
    const etiquetas: Record<string, string> = {
      crear: 'Crear',
      editar: 'Editar',
      estado: 'Cambio de estado',
      diagnostico: 'Diagnóstico',
      asignar_tecnico: 'Asignar técnico',
      repuesto: 'Repuesto',
      cobro: 'Cobro',
      cancelar: 'Cancelar',
      presupuesto: 'Presupuesto',
      aprobado: 'Aprobado',
      revision: 'Revisión',
    };
    return etiquetas[accion] ?? accion;
  }

  protected stockBajo(item: StockInventario): boolean {
    return Number(item.stock) <= Number(item.stock_minimo);
  }
}
