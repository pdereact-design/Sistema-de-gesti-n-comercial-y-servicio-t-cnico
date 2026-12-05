import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap, type Observable } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { CajaService } from '../../core/services/caja.service';
import { InventarioService } from '../../core/services/inventario.service';
import { ProductosService } from '../../core/services/productos.service';
import { ServicioService } from '../../core/services/servicio.service';
import { VentasService } from '../../core/services/ventas.service';

import type { MovimientoCaja, SesionCaja } from '../../core/models/caja.models';
import type { AlertaInventario } from '../../core/models/inventario.models';
import type { Rol } from '../../core/models/auth.models';
import type { OrdenServicio } from '../../core/models/servicio.models';
import type { Venta } from '../../core/models/venta.models';

interface CajaDashboard {
  sesion: SesionCaja | null;
  movimientos: MovimientoCaja[];
  error: string | null;
}

interface AccesoRapido {
  label: string;
  desc: string;
  route: string;
  path: string;
  roles: Rol[];
}

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly productosService = inject(ProductosService);
  private readonly inventarioService = inject(InventarioService);
  private readonly ventasService = inject(VentasService);
  private readonly servicioService = inject(ServicioService);
  private readonly cajaService = inject(CajaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly usuarioNombre = computed(
    () => this.auth.usuario()?.nombre ?? 'Usuario',
  );

  protected readonly fechaHoy = new Date().toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  protected readonly saludo = computed(() => {
    const hora = new Date().getHours();
    if (hora < 12) return 'Buenos días';
    if (hora < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  protected readonly cargando = signal(true);
  protected readonly erroresCarga = signal<string[]>([]);
  protected readonly actualizadoA = signal('');

  protected readonly productosDisponibles = signal(false);
  protected readonly productosActivos = signal(0);

  protected readonly alertasDisponibles = signal(false);
  protected readonly alertasStockData = signal<AlertaInventario[]>([]);

  protected readonly ventasDisponibles = signal(false);
  protected readonly ventasData = signal<Venta[]>([]);

  protected readonly ordenesDisponibles = signal(false);
  protected readonly ordenesData = signal<OrdenServicio[]>([]);

  protected readonly cajaInfo = signal<CajaDashboard>({
    sesion: null,
    movimientos: [],
    error: null,
  });

  protected readonly puedeVerVentas = computed(() =>
    this.auth.tieneRol('admin', 'ventas'),
  );

  protected readonly puedeVerCaja = computed(() =>
    this.auth.tieneRol('admin', 'ventas'),
  );

  protected readonly puedeVerInventario = computed(() =>
    this.auth.tieneRol('admin', 'almacen', 'tecnico'),
  );

  protected readonly puedeVerServicio = computed(() =>
    this.auth.tieneRol('admin', 'ventas', 'tecnico'),
  );

  protected readonly accesos = computed(() => {
    const rol = this.auth.rol();
    const items: AccesoRapido[] = [
      {
        label: 'Ventas',
        desc: 'Registrar y consultar ventas',
        route: '/admin/ventas',
        path: 'M12 5v14M5 12h14',
        roles: ['admin', 'ventas'],
      },
      {
        label: 'Inventario',
        desc: 'Gestionar existencias',
        route: '/admin/inventario',
        path: 'M20 6H4V4h16v2zm-2 4H6v2h12v-2zm-2 8H8v-4h8v4z',
        roles: ['admin', 'almacen', 'tecnico'],
      },
      {
        label: 'Servicio técnico',
        desc: 'Consultar órdenes',
        route: '/admin/servicio',
        path: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
        roles: ['admin', 'ventas', 'tecnico'],
      },
      {
        label: 'Clientes',
        desc: 'Consultar clientes',
        route: '/admin/clientes',
        path: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
        roles: ['admin', 'ventas', 'tecnico'],
      },
      {
        label: 'Caja',
        desc: 'Ver sesión y movimientos',
        route: '/admin/caja',
        path: 'M7 4h10v2H7V4zm10 4H7c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-8c0-1.1-.9-2-2-2zm-3 8H10v-2h4v2z',
        roles: ['admin', 'ventas'],
      },
    ];

    return rol ? items.filter((item) => item.roles.includes(rol)) : [];
  });

  protected readonly ventasHoy = computed(() =>
    this.ventasData().filter((venta) =>
      venta.estado === 'completada' && this.esHoy(venta.created_at),
    ),
  );

  protected readonly totalVentasHoy = computed(() =>
    this.ventasHoy().reduce((total, venta) => total + Number(venta.total || 0), 0),
  );

  protected readonly ordenesAbiertas = computed(() =>
    this.ordenesData().filter(
      (orden) => orden.estado !== 'entregado' && orden.estado !== 'cancelado',
    ),
  );

  protected readonly ordenesUrgentes = computed(() =>
    this.ordenesAbiertas().filter((orden) => orden.prioridad === 'urgente').length,
  );

  protected readonly kpis = computed(() => {
    const indicadores: {
      titulo: string;
      valor: string;
      porcentaje: string;
      tendencia: string;
      color: string;
      icono: string;
      roles: Rol[];
    }[] = [
      {
        titulo: 'Ventas de hoy',
        valor: this.ventasDisponibles() ? this.formatoMoneda(this.totalVentasHoy()) : '—',
        porcentaje: this.ventasDisponibles()
          ? `${this.ventasHoy().length} ventas registradas`
          : 'No disponible',
        tendencia: this.ventasHoy().length > 0 ? 'up' : 'neutral',
        color: 'accent',
        icono: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
        roles: ['admin', 'ventas'],
      },
      {
        titulo: 'Productos activos',
        valor: this.productosDisponibles() ? String(this.productosActivos()) : '—',
        porcentaje: 'En el catálogo',
        tendencia: 'neutral',
        color: 'info',
        icono: 'M20 6H4V4h16v2zm-2 4H6v2h12v-2zm0 4H6v2h12v-2zm0 4H6v2h12v-2z',
        roles: ['admin', 'ventas', 'almacen', 'tecnico'],
      },
      {
        titulo: 'Alertas de stock',
        valor: this.alertasDisponibles() ? String(this.alertasStockData().length) : '—',
        porcentaje: this.alertasDisponibles()
          ? `${this.stockSinExistencias()} sin stock`
          : 'No disponible',
        tendencia: this.alertasStockData().length > 0 ? 'down' : 'neutral',
        color: 'warn',
        icono: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
        roles: ['admin', 'ventas', 'almacen', 'tecnico'],
      },
      {
        titulo: 'Órdenes pendientes',
        valor: this.ordenesDisponibles() ? String(this.ordenesAbiertas().length) : '—',
        porcentaje: this.ordenesDisponibles()
          ? `${this.ordenesUrgentes()} urgentes`
          : 'No disponible',
        tendencia: this.ordenesUrgentes() > 0 ? 'down' : 'neutral',
        color: 'danger',
        icono: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z',
        roles: ['admin', 'ventas', 'tecnico'],
      },
    ];

    const rol = this.auth.rol();
    return rol ? indicadores.filter((indicador) => indicador.roles.includes(rol)) : [];
  });

  protected readonly ventasSemanales = computed(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const dias = Array.from({ length: 7 }, (_, indice) => {
      const fecha = new Date(hoy);
      fecha.setDate(hoy.getDate() - 6 + indice);
      const clave = this.claveFecha(fecha);
      const valor = this.ventasData()
        .filter((venta) =>
          venta.estado === 'completada' && this.claveFecha(new Date(venta.created_at)) === clave,
        )
        .reduce((total, venta) => total + Number(venta.total || 0), 0);

      const dia = new Intl.DateTimeFormat('es-PE', { weekday: 'short' })
        .format(fecha)
        .replace('.', '');

      return {
        dia: dia.charAt(0).toUpperCase() + dia.slice(1),
        valor,
      };
    });

    const max = Math.max(1, ...dias.map((dia) => dia.valor));
    return dias.map((dia) => ({ ...dia, max }));
  });

  protected readonly ventasRecientes = computed(() =>
    [...this.ventasData()]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5),
  );

  protected readonly alertasStock = computed(() =>
    [...this.alertasStockData()]
      .sort((a, b) => Number(b.faltante) - Number(a.faltante))
      .slice(0, 4),
  );

  protected readonly ordenesServicio = computed(() =>
    [...this.ordenesData()]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5),
  );

  protected readonly resumenDia = computed(() => {
    const partes: string[] = [];

    if (this.puedeVerVentas()) {
      partes.push(this.ventasDisponibles()
        ? `${this.ventasHoy().length} ventas hoy`
        : 'Ventas no disponibles');
    }

    if (this.puedeVerServicio()) {
      partes.push(this.ordenesDisponibles()
        ? `${this.ordenesAbiertas().length} órdenes pendientes`
        : 'Servicios no disponibles');
    }

    if (this.puedeVerCaja()) {
      const caja = this.cajaInfo();
      partes.push(
        caja.error
          ? 'caja no disponible'
          : caja.sesion
            ? 'caja abierta'
            : 'sin sesión de caja',
      );
    }

    return partes.length ? partes.join(' · ') : 'Resumen de operaciones según tu perfil';
  });

  protected readonly ingresosCaja = computed(() =>
    this.cajaInfo().movimientos
      .filter((movimiento) => movimiento.tipo === 'ingreso')
      .reduce((total, movimiento) => total + Number(movimiento.monto || 0), 0),
  );

  protected readonly egresosCaja = computed(() =>
    this.cajaInfo().movimientos
      .filter((movimiento) => movimiento.tipo === 'egreso')
      .reduce((total, movimiento) => total + Number(movimiento.monto || 0), 0),
  );

  protected readonly efectivoEsperado = computed(() => {
    const sesion = this.cajaInfo().sesion;
    if (!sesion) return 0;

    if (sesion.monto_esperado_actual !== undefined && sesion.monto_esperado_actual !== null) {
      return Number(sesion.monto_esperado_actual);
    }

    const movimientosEfectivo = this.cajaInfo().movimientos
      .filter((movimiento) => movimiento.medio_pago === 'efectivo')
      .reduce(
        (total, movimiento) =>
          total + (movimiento.tipo === 'ingreso' ? 1 : -1) * Number(movimiento.monto || 0),
        0,
      );

    return Number(sesion.monto_apertura || 0) + movimientosEfectivo;
  });

  ngOnInit(): void {
    if (this.auth.usuario()) {
      this.cargarDashboard();
      return;
    }

    this.auth.cargarPerfil()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.cargarDashboard());
  }

  protected recargarDashboard(): void {
    this.cargarDashboard();
  }

  private cargarDashboard(): void {
    this.cargando.set(true);
    this.erroresCarga.set([]);

    const rango = this.rangoUltimosSieteDias();
    const puedeVentas = this.puedeVerVentas();
    const puedeServicio = this.puedeVerServicio();
    const puedeCaja = this.puedeVerCaja();

    const productos$ = this.productosService.getProductos({ activo: true }).pipe(
      map((respuesta) => respuesta.success ? (respuesta.data ?? []) : null),
      catchError(() => of(null)),
    );

    const alertas$ = this.inventarioService.listarAlertas().pipe(
      map((respuesta) => respuesta.success ? (respuesta.data ?? []) : null),
      catchError(() => of(null)),
    );

    const ventas$ = puedeVentas
      ? this.ventasService.listar({
          fecha_desde: rango.desde,
          fecha_hasta: rango.hasta,
          limite: 200,
        }).pipe(
          map((respuesta) => respuesta.success ? (respuesta.data ?? []) : null),
          catchError(() => of(null)),
        )
      : of(null);

    const ordenes$ = puedeServicio
      ? this.servicioService.listar({ limite: 200 }).pipe(
          map((respuesta) => respuesta.success ? (respuesta.data ?? []) : null),
          catchError(() => of(null)),
        )
      : of(null);

    const caja$ = puedeCaja ? this.cargarCaja() : of(null);

    forkJoin({
      productos: productos$,
      alertas: alertas$,
      ventas: ventas$,
      ordenes: ordenes$,
      caja: caja$,
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => {
          const errores: string[] = [];

          this.productosDisponibles.set(resultado.productos !== null);
          this.productosActivos.set(resultado.productos?.length ?? 0);
          if (resultado.productos === null) errores.push('productos');

          this.alertasDisponibles.set(resultado.alertas !== null);
          this.alertasStockData.set(resultado.alertas ?? []);
          if (resultado.alertas === null) errores.push('alertas de inventario');

          this.ventasDisponibles.set(puedeVentas && resultado.ventas !== null);
          this.ventasData.set(resultado.ventas ?? []);
          if (puedeVentas && resultado.ventas === null) errores.push('ventas');

          this.ordenesDisponibles.set(puedeServicio && resultado.ordenes !== null);
          this.ordenesData.set(resultado.ordenes ?? []);
          if (puedeServicio && resultado.ordenes === null) errores.push('servicio técnico');

          if (resultado.caja) {
            this.cajaInfo.set(resultado.caja);
            if (resultado.caja.error) errores.push(resultado.caja.error);
          } else {
            this.cajaInfo.set({ sesion: null, movimientos: [], error: null });
          }

          this.erroresCarga.set(errores);
          this.actualizadoA.set(
            new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
          );
          this.cargando.set(false);
        },
        error: () => {
          this.erroresCarga.set(['No se pudo completar la carga del Dashboard.']);
          this.cargando.set(false);
        },
      });
  }

  private cargarCaja(): Observable<CajaDashboard> {
    return this.cajaService.obtenerSesionActiva().pipe(
      switchMap((respuesta) => {
        if (!respuesta.success || !respuesta.data) {
          return of({
            sesion: null,
            movimientos: [],
            error: 'No se pudo consultar la sesión de caja.',
          } satisfies CajaDashboard);
        }

        const sesion = respuesta.data;
        return this.cajaService.listarMovimientos({
          sesion_id: sesion.id,
          limite: 500,
        }).pipe(
          map((movimientos) => ({
            sesion,
            movimientos: movimientos.success ? (movimientos.data ?? []) : [],
            error: movimientos.success ? null : 'No se pudieron cargar los movimientos de caja.',
          })),
          catchError(() => of({
            sesion,
            movimientos: [],
            error: 'No se pudieron cargar los movimientos de caja.',
          })),
        );
      }),
      catchError((error: { status?: number }) => of({
        sesion: null,
        movimientos: [],
        error: error.status === 404 ? null : 'No se pudo consultar la sesión de caja.',
      })),
    );
  }

  protected stockSinExistencias(): number {
    return this.alertasStockData()
      .filter((alerta) => Number(alerta.stock_actual) <= 0)
      .length;
  }

  protected esStockCero(stock: number | string): boolean {
    return Number(stock) <= 0;
  }

  protected pct(valor: number, maximo: number): string {
    if (maximo <= 0) return '4%';
    return `${Math.max(4, Math.round((valor / maximo) * 100))}%`;
  }

  protected formatoMoneda(valor: number | string | null | undefined): string {
    return `S/ ${Number(valor ?? 0).toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  protected formatoFecha(valor: string): string {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';

    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(fecha);
  }

  protected nombreCliente(venta: Venta): string {
    const nombre = `${venta.cliente_nombre ?? ''} ${venta.cliente_apellido ?? ''}`.trim();
    return nombre || 'Cliente general';
  }

  protected colorEstadoVenta(estado: string): string {
    return ({
      completada: 'success',
      pendiente: 'warning',
      anulada: 'danger',
    } as Record<string, string>)[estado] ?? 'neutral';
  }

  protected labelEstadoVenta(estado: string): string {
    return ({
      completada: 'Completada',
      pendiente: 'Pendiente',
      anulada: 'Anulada',
    } as Record<string, string>)[estado] ?? estado;
  }

  protected colorEstadoOrden(estado: string): string {
    return ({
      recibido: 'neutral',
      diagnostico: 'info',
      presupuesto: 'info',
      aprobado: 'info',
      en_reparacion: 'warning',
      esperando_repuesto: 'warning',
      revision_final: 'warning',
      listo: 'success',
      entregado: 'success',
      cancelado: 'danger',
    } as Record<string, string>)[estado] ?? 'neutral';
  }

  protected labelEstadoOrden(estado: string): string {
    return ({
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
    } as Record<string, string>)[estado] ?? estado;
  }

  protected colorPrioridad(prioridad: string): string {
    return ({
      baja: 'neutral',
      normal: 'info',
      alta: 'warning',
      urgente: 'danger',
    } as Record<string, string>)[prioridad] ?? 'neutral';
  }

  protected labelPrioridad(prioridad: string): string {
    return ({
      baja: 'Baja',
      normal: 'Normal',
      alta: 'Alta',
      urgente: 'Urgente',
    } as Record<string, string>)[prioridad] ?? prioridad;
  }

  protected trackById<T extends { id: number }>(_index: number, item: T): number {
    return item.id;
  }

  private rangoUltimosSieteDias(): { desde: string; hasta: string } {
    const ahora = new Date();
    const inicio = new Date(ahora);
    inicio.setDate(ahora.getDate() - 6);
    inicio.setHours(0, 0, 0, 0);

    return {
      desde: inicio.toISOString(),
      hasta: ahora.toISOString(),
    };
  }

  private esHoy(valor: string): boolean {
    return this.claveFecha(new Date(valor)) === this.claveFecha(new Date());
  }

  private claveFecha(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }
}
