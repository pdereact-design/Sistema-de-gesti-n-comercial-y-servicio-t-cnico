import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { concat, forkJoin, tap, toArray } from 'rxjs';
import type { Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../../../environments/environment';

import { ServicioService } from '../../core/services/servicio.service';
import { ClientesService } from '../../core/services/clientes.service';
import { ModelosService } from '../../core/services/modelos.service';
import { InventarioService } from '../../core/services/inventario.service';
import { ProductosService } from '../../core/services/productos.service';
import { AuthService } from '../../core/services/auth.service';

import type { Cliente } from '../../core/models/cliente.models';
import type { ModeloIphone } from '../../core/models/producto.models';
import type { Producto } from '../../core/models/producto.models';
import type { StockInventario } from '../../core/models/inventario.models';
import type {
  OrdenServicio,
  OrdenServicioDetalle,
  EstadoServicio,
  PrioridadServicio,
  CrearOrdenServicioPayload,
  DiagnosticoServicioPayload,
  MetodoPagoServicio,
} from '../../core/models/servicio.models';
import type { ApiResponse } from '../../core/models/auth.models';

interface TecnicoServicio {
  id: number;
  nombre: string;
  apellido: string;
  rol: string;
  activo: boolean;
}

type FiltroEstado = '' | EstadoServicio;
type FiltroPrioridad = '' | PrioridadServicio;

@Component({
  selector: 'app-servicio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './servicio.html',
  styleUrl: './servicio.scss',
})
export class Servicio implements OnInit {
  private readonly servicio = inject(ServicioService);
  private readonly clientesService = inject(ClientesService);
  private readonly modelosService = inject(ModelosService);
  private readonly inventarioService = inject(InventarioService);
  private readonly productosService = inject(ProductosService);
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly ordenes = signal<OrdenServicio[]>([]);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly modelos = signal<ModeloIphone[]>([]);
  protected readonly tecnicos = signal<TecnicoServicio[]>([]);
  protected readonly repuestosDisponibles = signal<StockInventario[]>([]);

  protected readonly cargando = signal(false);
  protected readonly cargandoDetalle = signal(false);
  protected readonly guardando = signal(false);
  protected readonly cargandoCatalogos = signal(false);
  protected readonly cargandoRepuestos = signal(false);
  protected readonly guardandoGestion = signal(false);

  protected readonly error = signal('');
  protected readonly aviso = signal('');
  protected readonly errorGestion = signal('');

  protected readonly busqueda = signal('');
  protected readonly filtroEstado = signal<FiltroEstado>('');
  protected readonly filtroPrioridad = signal<FiltroPrioridad>('');
  protected readonly filtroTecnico = signal('');
  protected readonly filtroFechaDesde = signal('');
  protected readonly filtroFechaHasta = signal('');

  protected readonly mostrarFormulario = signal(false);
  protected readonly mostrarDetalle = signal(false);
  protected readonly mostrarGestion = signal(false);
  protected readonly editandoOrdenLista = signal(false);
  protected readonly formularioCobroAbierto = signal(false);
  protected readonly ordenSeleccionada = signal<OrdenServicioDetalle | null>(null);

  protected readonly estadoEditado = signal<EstadoServicio>('recibido');
  protected readonly tecnicoEditado = signal('');
  protected readonly diagnosticoForm = signal({
    diagnostico: '',
    trabajo_realizado: '',
    costo_mano_obra: '0',
    presupuesto: '',
    observaciones: '',
  });

  protected readonly busquedaRepuesto = signal('');
  protected readonly varianteRepuesto = signal('');
  protected readonly cantidadRepuesto = signal(1);
  protected readonly repuestosPendientes = signal<Array<{ variante_id: number; cantidad: number; producto: string; sku: string; stock: number }>>([]);
  protected readonly metodoPago = signal<MetodoPagoServicio>('efectivo');
  protected readonly montoEfectivo = signal('');
  protected readonly montoTarjeta = signal('');
  protected readonly montoTransferencia = signal('');

  protected readonly formulario = signal({
    cliente_id: '',
    modelo_iphone_id: '',
    imei: '',
    serie: '',
    capacidad: '',
    color: '',
    condicion_entrada: '',
    problema_reportado: '',
    prioridad: 'normal' as PrioridadServicio,
    fecha_estimada: '',
    tecnico_id: '',
    observaciones: '',
  });

  protected readonly puedeCrear = computed(() => this.auth.tieneRol('admin', 'ventas', 'tecnico'));
  protected readonly puedeGestionar = computed(() => this.auth.tieneRol('admin', 'tecnico'));
  protected readonly puedeAsignar = computed(() => this.auth.tieneRol('admin'));
  protected readonly puedeCobrar = computed(() => this.auth.tieneRol('admin', 'ventas'));

  protected readonly ordenesFiltradas = computed(() => {
    const texto = this.normalizar(this.busqueda());
    const estado = this.filtroEstado();
    const prioridad = this.filtroPrioridad();
    const tecnico = this.filtroTecnico();
    const fechaDesde = this.filtroFechaDesde();
    const fechaHasta = this.filtroFechaHasta();
    return this.ordenes().filter(orden => {
      if (estado && orden.estado !== estado) return false;
      if (prioridad && orden.prioridad !== prioridad) return false;
      if (tecnico && String(orden.tecnico_id ?? '') !== tecnico) return false;
      const dia = orden.created_at?.slice(0, 10);
      if (fechaDesde && (!dia || dia < fechaDesde)) return false;
      if (fechaHasta && (!dia || dia > fechaHasta)) return false;
      if (!texto) return true;
      const contenido = [orden.numero_orden, orden.cliente_nombre, orden.cliente_apellido,
        orden.tecnico, orden.modelo, orden.problema_reportado, orden.imei].filter(Boolean).join(' ');
      return this.normalizar(contenido).includes(texto);
    });
  });

  protected readonly repuestosFiltrados = computed(() => {
    const q = this.normalizar(this.busquedaRepuesto());
    return this.repuestosDisponibles().filter(item =>
      Number(item.stock) > 0 && (!q || this.normalizar(`${item.producto} ${item.sku}`).includes(q))
    );
  });

  protected readonly totalOrdenes = computed(() => this.ordenes().length);
  protected readonly ordenesPendientes = computed(() => this.ordenes().filter(o => !['entregado', 'cancelado'].includes(o.estado)).length);
  protected readonly ordenesListas = computed(() => this.ordenes().filter(o => o.estado === 'listo').length);
  protected readonly ordenesEntregadas = computed(() => this.ordenes().filter(o => o.estado === 'entregado').length);

  // Recarga desde el backend al cambiar filtros (el backend ya filtra por
  // estado, prioridad, técnico y fechas; la búsqueda de texto sigue local).
  private readonly recargarAlFiltrar = effect(() => {
    this.filtroEstado();
    this.filtroPrioridad();
    this.filtroTecnico();
    this.filtroFechaDesde();
    this.filtroFechaHasta();
    this.cargarOrdenes();
  });

  ngOnInit(): void {
    // El filtro por técnico solo aplica a quienes ven órdenes de todo el equipo.
    if (this.auth.tieneRol('admin', 'ventas')) this.cargarTecnicos();
  }

  protected cargarOrdenes(): void {
    this.cargando.set(true);
    this.error.set('');
    const tecnico = this.filtroTecnico();
    this.servicio.listar({
      limite: 200,
      estado: this.filtroEstado() || undefined,
      prioridad: this.filtroPrioridad() || undefined,
      tecnico_id: tecnico ? Number(tecnico) : undefined,
      fecha_desde: this.filtroFechaDesde() || undefined,
      fecha_hasta: this.filtroFechaHasta() || undefined,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: respuesta => { this.ordenes.set(respuesta.data ?? []); this.cargando.set(false); },
      error: err => { this.error.set(err.error?.message ?? 'No se pudieron cargar las órdenes.'); this.cargando.set(false); },
    });
  }

  protected abrirFormulario(): void {
    this.error.set(''); this.aviso.set('');
    this.formulario.set({ cliente_id: '', modelo_iphone_id: '', imei: '', serie: '', capacidad: '', color: '',
      condicion_entrada: '', problema_reportado: '', prioridad: 'normal', fecha_estimada: '', tecnico_id: '', observaciones: '' });
    this.mostrarFormulario.set(true);
    this.cargarCatalogos();
  }

  protected cerrarFormulario(): void { if (!this.guardando()) this.mostrarFormulario.set(false); }

  protected actualizarCampo(campo: string, valor: string): void {
    this.formulario.update(actual => ({ ...actual, [campo]: valor }));
  }

  private cargarCatalogos(): void {
    this.cargandoCatalogos.set(true);
    this.clientesService.listarActivos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => this.clientes.set(r.data ?? []),
      error: () => this.error.set('No se pudieron cargar los clientes.'),
    });
    this.modelosService.listar(true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => this.modelos.set(r.data ?? []),
      error: () => this.error.set('No se pudieron cargar los modelos.'),
    });
    if (this.puedeAsignar()) this.cargarTecnicos();
    this.cargandoCatalogos.set(false);
  }

  private cargarTecnicos(): void {
    this.http.get<ApiResponse<TecnicoServicio[]>>(`${this.apiUrl}/usuarios`)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: r => this.tecnicos.set((r.data ?? []).filter(t => t.rol === 'tecnico' && t.activo)),
        error: () => this.errorGestion.set('No se pudieron cargar los técnicos.'),
      });
  }

  protected registrarOrden(): void {
    const d = this.formulario();
    if (!d.modelo_iphone_id || !Number.isInteger(Number(d.modelo_iphone_id))) {
      this.error.set('Debes seleccionar el modelo de iPhone para registrar la orden.');
      return;
    }
    if (!d.problema_reportado.trim()) { this.error.set('Debes indicar el problema reportado.'); return; }
    const payload: CrearOrdenServicioPayload = {
      cliente_id: d.cliente_id ? Number(d.cliente_id) : null,
      modelo_iphone_id: d.modelo_iphone_id ? Number(d.modelo_iphone_id) : null,
      imei: d.imei.trim() || undefined,
      serie: d.serie.trim() || undefined,
      capacidad: d.capacidad.trim() || undefined,
      color: d.color.trim() || undefined,
      condicion_entrada: d.condicion_entrada.trim() || undefined,
      problema_reportado: d.problema_reportado.trim(),
      prioridad: d.prioridad,
      fecha_estimada: d.fecha_estimada || null,
      tecnico_id: this.puedeAsignar() && d.tecnico_id ? Number(d.tecnico_id) : undefined,
      observaciones: d.observaciones.trim() || undefined,
    };
    this.guardando.set(true); this.error.set('');
    this.servicio.crear(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.guardando.set(false); this.mostrarFormulario.set(false); this.aviso.set(r.message ?? 'Orden registrada correctamente.'); this.cargarOrdenes(); },
      error: e => { this.guardando.set(false); this.error.set(e.error?.message ?? 'No se pudo registrar la orden.'); },
    });
  }

  protected verDetalle(orden: OrdenServicio): void { this.abrirOrden(orden.id, 'detalle'); }
  protected abrirGestion(orden: OrdenServicio): void { this.abrirOrden(orden.id, 'gestion'); }

  private abrirOrden(id: number, modo: 'detalle' | 'gestion'): void {
    this.cargandoDetalle.set(true); this.errorGestion.set(''); this.error.set('');
    this.servicio.obtener(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => {
        const orden = r.data ?? null;
        this.ordenSeleccionada.set(orden);
        this.editandoOrdenLista.set(false);
        this.formularioCobroAbierto.set(false);
        if (orden) {
          this.estadoEditado.set(orden.estado);
          this.tecnicoEditado.set(orden.tecnico_id ? String(orden.tecnico_id) : '');
          this.diagnosticoForm.set({ diagnostico: orden.diagnostico ?? '', trabajo_realizado: orden.trabajo_realizado ?? '',
            costo_mano_obra: String(orden.costo_mano_obra ?? 0),
            presupuesto: orden.monto_presupuesto != null ? String(orden.monto_presupuesto) : '',
            observaciones: orden.observaciones ?? '' });
          if (modo === 'gestion') {
            this.repuestosPendientes.set([]);
            this.varianteRepuesto.set('');
            this.cantidadRepuesto.set(1);
            this.mostrarGestion.set(true);
            if (orden.estado !== 'listo') this.cargarRepuestosDeCategoria();
            if (this.puedeAsignar() && orden.estado !== 'listo') this.cargarTecnicos();
          } else this.mostrarDetalle.set(true);
        }
        this.cargandoDetalle.set(false);
      },
      error: e => { this.error.set(e.error?.message ?? 'No se pudo cargar el detalle.'); this.cargandoDetalle.set(false); },
    });
  }

  protected cerrarDetalle(): void { this.mostrarDetalle.set(false); this.ordenSeleccionada.set(null); }
  protected cerrarGestion(): void {
    if (!this.guardandoGestion()) {
      this.mostrarGestion.set(false);
      this.ordenSeleccionada.set(null);
      this.editandoOrdenLista.set(false);
      this.formularioCobroAbierto.set(false);
      this.repuestosPendientes.set([]);
    }
  }

  protected actualizarDiagnosticoCampo(campo: keyof DiagnosticoServicioPayload, valor: string): void {
    this.diagnosticoForm.update(actual => ({ ...actual, [campo]: valor }));
  }

  protected hayCambiosGestion(): boolean {
    const orden = this.ordenSeleccionada();
    if (!orden || !this.puedeActualizarOrden()) return false;

    const d = this.diagnosticoForm();
    const diagnosticoCambio = this.puedeGestionar() && (
      d.diagnostico.trim() !== (orden.diagnostico ?? '').trim() ||
      d.trabajo_realizado.trim() !== (orden.trabajo_realizado ?? '').trim() ||
      Number(d.costo_mano_obra) !== Number(orden.costo_mano_obra ?? 0) ||
      Number(d.presupuesto || 0) !== Number(orden.monto_presupuesto ?? 0) ||
      d.observaciones.trim() !== (orden.observaciones ?? '').trim()
    );

    const estadoCambio = this.puedeGestionar() && this.estadoEditado() !== orden.estado;
    const tecnicoCambio = this.puedeAsignar() &&
      this.tecnicoEditado() !== (orden.tecnico_id ? String(orden.tecnico_id) : '');

    return diagnosticoCambio || estadoCambio || tecnicoCambio || this.repuestosPendientes().length > 0;
  }

  protected guardarCambiosGestion(): void {
    const orden = this.ordenSeleccionada();
    if (!orden || this.guardandoGestion() || !this.puedeActualizarOrden()) return;

    const d = this.diagnosticoForm();
    const costo = Number(d.costo_mano_obra);
    const pendientes = [...this.repuestosPendientes()];

    const diagnosticoCambio = this.puedeGestionar() && (
      d.diagnostico.trim() !== (orden.diagnostico ?? '').trim() ||
      d.trabajo_realizado.trim() !== (orden.trabajo_realizado ?? '').trim() ||
      costo !== Number(orden.costo_mano_obra ?? 0) ||
      Number(d.presupuesto || 0) !== Number(orden.monto_presupuesto ?? 0) ||
      d.observaciones.trim() !== (orden.observaciones ?? '').trim()
    );
    const tecnicoCambio = this.puedeAsignar() &&
      this.tecnicoEditado() !== (orden.tecnico_id ? String(orden.tecnico_id) : '');
    const estadoCambio = this.puedeGestionar() && this.estadoEditado() !== orden.estado;

    if (!diagnosticoCambio && !tecnicoCambio && !estadoCambio && !pendientes.length) {
      this.errorGestion.set('No hay cambios pendientes por guardar.');
      return;
    }

    if (diagnosticoCambio) {
      if (!d.diagnostico.trim()) {
        this.errorGestion.set('Ingresa el diagnóstico antes de guardar los cambios.');
        return;
      }
      if (!Number.isFinite(costo) || costo < 0) {
        this.errorGestion.set('El costo de mano de obra no es válido.');
        return;
      }
      const presupuesto = d.presupuesto.trim() ? Number(d.presupuesto) : undefined;
      if (presupuesto !== undefined && (!Number.isFinite(presupuesto) || presupuesto < 0)) {
        this.errorGestion.set('El presupuesto no es válido.');
        return;
      }
    }

    if (tecnicoCambio && !Number(this.tecnicoEditado())) {
      this.errorGestion.set('Selecciona un técnico válido. El backend actual no permite quitar la asignación.');
      return;
    }

    const transiciones: Record<EstadoServicio, EstadoServicio[]> = {
      recibido: ['diagnostico', 'cancelado'],
      diagnostico: ['presupuesto', 'en_reparacion', 'esperando_repuesto', 'cancelado'],
      presupuesto: ['aprobado', 'diagnostico', 'cancelado'],
      aprobado: ['en_reparacion', 'cancelado'],
      en_reparacion: ['esperando_repuesto', 'revision_final', 'listo'],
      esperando_repuesto: ['en_reparacion', 'revision_final'],
      revision_final: ['listo', 'en_reparacion'],
      listo: ['entregado'],
      entregado: [],
      cancelado: [],
    };

    const rutaEstados: EstadoServicio[] = [];
    if (estadoCambio) {
      let actual = orden.estado;
      const destino = this.estadoEditado();
      const visitados = new Set<EstadoServicio>();
      while (actual !== destino) {
        if (visitados.has(actual)) {
          this.errorGestion.set('No se encontró una transición válida hacia el estado seleccionado.');
          return;
        }
        visitados.add(actual);
        const siguiente = transiciones[actual]?.find(estado =>
          estado === destino || this.puedeLlegarA(estado, destino, transiciones, new Set([actual]))
        );
        if (!siguiente) {
          this.errorGestion.set(`No se puede pasar de ${actual} a ${destino} con las transiciones permitidas.`);
          return;
        }
        rutaEstados.push(siguiente);
        actual = siguiente;
      }
    }

    const estadosConRepuestos: EstadoServicio[] = ['diagnostico', 'presupuesto', 'en_reparacion', 'esperando_repuesto'];
    if (pendientes.length && !estadosConRepuestos.includes(orden.estado) &&
        !rutaEstados.some(estado => estadosConRepuestos.includes(estado))) {
      this.errorGestion.set('Para agregar repuestos, primero selecciona un estado de diagnóstico o reparación.');
      return;
    }

    const acciones: Array<{ request: Observable<unknown>; repuesto?: typeof pendientes[number] }> = [];

    if (diagnosticoCambio) {
      const payload: DiagnosticoServicioPayload = {
        diagnostico: d.diagnostico.trim(),
        trabajo_realizado: d.trabajo_realizado.trim(),
        costo_mano_obra: costo,
        presupuesto: d.presupuesto.trim() ? Number(d.presupuesto) : undefined,
        observaciones: d.observaciones.trim(),
      };
      acciones.push({ request: this.servicio.actualizarDiagnostico(orden.id, payload) });
    }

    if (tecnicoCambio) {
      acciones.push({ request: this.servicio.asignarTecnico(orden.id, Number(this.tecnicoEditado())) });
    }

    let repuestosProgramados = false;
    const agregarAccionesRepuestos = () => {
      if (repuestosProgramados) return;
      repuestosProgramados = true;
      for (const repuesto of pendientes) {
        acciones.push({
          request: this.servicio.agregarRepuesto(orden.id, {
            variante_id: repuesto.variante_id,
            cantidad: repuesto.cantidad,
          }),
          repuesto,
        });
      }
    };

    if (estadosConRepuestos.includes(orden.estado)) agregarAccionesRepuestos();

    for (const estado of rutaEstados) {
      acciones.push({ request: this.servicio.cambiarEstado(orden.id, estado) });
      if (estadosConRepuestos.includes(estado)) agregarAccionesRepuestos();
    }

    if (pendientes.length && !repuestosProgramados) {
      this.errorGestion.set('No se pudo determinar un estado válido para registrar los repuestos.');
      return;
    }

    this.guardandoGestion.set(true);
    this.errorGestion.set('');
    let completadas = 0;

    concat(...acciones.map(accion => accion.request.pipe(tap(() => {
      completadas++;
      if (accion.repuesto) {
        this.repuestosPendientes.update(lista =>
          lista.filter(item => item.variante_id !== accion.repuesto!.variante_id)
        );
      }
    })))).pipe(
      toArray(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.guardandoGestion.set(false);
        this.repuestosPendientes.set([]);
        this.mostrarGestion.set(false);
        this.ordenSeleccionada.set(null);
        this.aviso.set('Los cambios y repuestos de la orden se guardaron correctamente.');
        this.cargarOrdenes();
      },
      error: e => {
        this.guardandoGestion.set(false);
        const mensaje = e.error?.message ?? 'No se pudo completar la actualización.';
        this.errorGestion.set(
          completadas > 0
            ? `Se completaron ${completadas} operación(es), pero otra falló: ${mensaje}. La ventana permanece abierta. Revisa lo guardado antes de reintentar.`
            : mensaje,
        );
        this.cargarOrdenes();
      },
    });
  }

  private puedeLlegarA(
    desde: EstadoServicio,
    destino: EstadoServicio,
    transiciones: Record<EstadoServicio, EstadoServicio[]>,
    visitados: Set<EstadoServicio>,
  ): boolean {
    if (desde === destino) return true;
    if (visitados.has(desde)) return false;
    visitados.add(desde);
    return (transiciones[desde] ?? []).some(siguiente =>
      siguiente === destino || this.puedeLlegarA(siguiente, destino, transiciones, new Set(visitados))
    );
  }

  private cargarRepuestosDeCategoria(): void {
    this.cargandoRepuestos.set(true); this.repuestosDisponibles.set([]);
    forkJoin({
      productos: this.productosService.getProductos({ tipo: 'repuesto', activo: true }),
      inventario: this.inventarioService.listar({ tipo: 'repuesto' }),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ productos, inventario }) => {
        const productosRepuesto = (productos.data ?? []).filter((p: Producto) =>
          this.normalizar(p.categoria).includes('repuesto')
        );
        const orden = this.ordenSeleccionada();
        const modeloOrden = this.normalizar(orden?.modelo);
        if (!orden || !modeloOrden) {
          this.repuestosDisponibles.set([]);
          this.cargandoRepuestos.set(false);
          this.errorGestion.set('La orden no tiene un modelo de iPhone asociado.');
          return;
        }
        const disponibles = (inventario.data ?? []).filter(item =>
          productosRepuesto.some(p => p.id === item.producto_id) && Number(item.stock) > 0
        );
        if (!productosRepuesto.length || !disponibles.length) {
          this.repuestosDisponibles.set([]);
          this.cargandoRepuestos.set(false);
          return;
        }
        forkJoin(productosRepuesto.map(p => this.productosService.getProductoById(p.id)))
          .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: detalles => {
              const compatibles = new Set<number>();
              for (const respuesta of detalles) {
                const detalle = respuesta.data;
                if (!detalle?.modelos_compatibles) continue;
                let modelos: string[] = [];
                try {
                  const parsed: unknown = JSON.parse(detalle.modelos_compatibles);
                  if (Array.isArray(parsed)) modelos = parsed.filter((v): v is string => typeof v === 'string');
                } catch {
                  modelos = detalle.modelos_compatibles.split(',').map(v => v.trim()).filter(Boolean);
                }
                if (modelos.some(nombre => this.normalizar(nombre) === modeloOrden)) compatibles.add(detalle.id);
              }
              this.repuestosDisponibles.set(disponibles.filter(item => compatibles.has(item.producto_id)));
              this.cargandoRepuestos.set(false);
            },
            error: e => {
              this.cargandoRepuestos.set(false);
              this.errorGestion.set(e.error?.message ?? 'No se pudo consultar la compatibilidad de los repuestos.');
            },
          });
      },
      error: e => { this.cargandoRepuestos.set(false); this.errorGestion.set(e.error?.message ?? 'No se pudo cargar la categoría de repuestos.'); },
    });
  }

  protected agregarRepuesto(): void {
    const varianteId = Number(this.varianteRepuesto());
    const cantidad = Number(this.cantidadRepuesto());
    if (!varianteId || !Number.isInteger(cantidad) || cantidad <= 0) {
      this.errorGestion.set('Selecciona un repuesto y una cantidad válida.');
      return;
    }

    const item = this.repuestosDisponibles().find(p => p.variante_id === varianteId);
    if (!item) {
      this.errorGestion.set('El repuesto seleccionado ya no está disponible.');
      return;
    }

    const existente = this.repuestosPendientes().find(p => p.variante_id === varianteId);
    const cantidadAcumulada = cantidad + (existente?.cantidad ?? 0);
    if (cantidadAcumulada > Number(item.stock)) {
      this.errorGestion.set('La cantidad acumulada supera el stock disponible.');
      return;
    }

    if (existente) {
      this.repuestosPendientes.update(lista => lista.map(p => p === existente ? { ...p, cantidad: cantidadAcumulada } : p));
    } else {
      this.repuestosPendientes.update(lista => [...lista, {
        variante_id: varianteId,
        cantidad,
        producto: item.producto,
        sku: item.sku,
        stock: Number(item.stock),
      }]);
    }

    this.varianteRepuesto.set('');
    this.cantidadRepuesto.set(1);
    this.errorGestion.set('');
    this.aviso.set('Repuesto agregado a la lista pendiente. Se descontará del inventario al guardar los cambios.');
  }

  protected quitarRepuestoPendiente(varianteId: number): void {
    this.repuestosPendientes.update(lista => lista.filter(item => item.variante_id !== varianteId));
  }

  protected puedeEditarOrdenLista(): boolean {
    const orden = this.ordenSeleccionada();
    return this.puedeGestionar() && !!orden && orden.estado === 'listo' && !orden.cobrado;
  }

  protected iniciarEdicionOrdenLista(): void {
    if (!this.puedeEditarOrdenLista()) return;
    this.formularioCobroAbierto.set(false);
    this.errorGestion.set('');
    this.editandoOrdenLista.set(true);
    if (this.puedeAsignar()) this.cargarTecnicos();
  }

  protected cancelarEdicionOrdenLista(): void {
    const orden = this.ordenSeleccionada();
    this.editandoOrdenLista.set(false);
    this.errorGestion.set('');
    if (orden) {
      this.diagnosticoForm.set({
        diagnostico: orden.diagnostico ?? '',
        trabajo_realizado: orden.trabajo_realizado ?? '',
        costo_mano_obra: String(orden.costo_mano_obra ?? 0),
        presupuesto: orden.monto_presupuesto != null ? String(orden.monto_presupuesto) : '',
        observaciones: orden.observaciones ?? '',
      });
      this.tecnicoEditado.set(orden.tecnico_id ? String(orden.tecnico_id) : '');
    }
  }

  protected guardarEdicionOrdenLista(): void {
    const orden = this.ordenSeleccionada();
    if (!orden || !this.puedeEditarOrdenLista() || this.guardandoGestion()) return;

    const d = this.diagnosticoForm();
    const costo = Number(d.costo_mano_obra);
    const diagnosticoCambio = d.diagnostico.trim() !== (orden.diagnostico ?? '').trim()
      || d.trabajo_realizado.trim() !== (orden.trabajo_realizado ?? '').trim()
      || costo !== Number(orden.costo_mano_obra ?? 0)
      || d.observaciones.trim() !== (orden.observaciones ?? '').trim();
    const tecnicoCambio = this.puedeAsignar()
      && this.tecnicoEditado() !== (orden.tecnico_id ? String(orden.tecnico_id) : '');

    if (!diagnosticoCambio && !tecnicoCambio) {
      this.errorGestion.set('No hay cambios para guardar.');
      return;
    }

    if (diagnosticoCambio && !d.diagnostico.trim()) {
      this.errorGestion.set('El diagnóstico es obligatorio.');
      return;
    }
    if (diagnosticoCambio && (!Number.isFinite(costo) || costo < 0)) {
      this.errorGestion.set('El costo de mano de obra debe ser un importe válido mayor o igual a cero.');
      return;
    }
    if (tecnicoCambio && !Number(this.tecnicoEditado())) {
      this.errorGestion.set('Selecciona un técnico válido.');
      return;
    }

    const acciones: Observable<unknown>[] = [];
    if (diagnosticoCambio) {
      acciones.push(this.servicio.actualizarDiagnostico(orden.id, {
        diagnostico: d.diagnostico.trim(),
        trabajo_realizado: d.trabajo_realizado.trim(),
        costo_mano_obra: costo,
        presupuesto: d.presupuesto.trim() ? Number(d.presupuesto) : undefined,
        observaciones: d.observaciones.trim(),
      }));
    }
    if (tecnicoCambio) {
      acciones.push(this.servicio.asignarTecnico(orden.id, Number(this.tecnicoEditado())));
    }

    this.guardandoGestion.set(true);
    this.errorGestion.set('');
    let completadas = 0;

    concat(...acciones.map(request => request.pipe(tap(() => completadas++))))
      .pipe(toArray(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.guardandoGestion.set(false);
          this.editandoOrdenLista.set(false);
          this.mostrarGestion.set(false);
          this.ordenSeleccionada.set(null);
          this.aviso.set('Los datos de la reparación se actualizaron correctamente.');
          this.cargarOrdenes();
        },
        error: e => {
          this.guardandoGestion.set(false);
          const mensaje = e.error?.message ?? 'No se pudo actualizar la reparación.';
          this.errorGestion.set(
            completadas > 0
              ? `Se guardó una parte de la edición, pero otra operación falló: ${mensaje}. Revisa los datos antes de volver a guardar.`
              : mensaje,
          );
          this.recargarDetalle(orden.id);
          this.cargarOrdenes();
        },
      });
  }

  protected abrirFormularioCobro(): void {
    if (!this.puedeCobrarOrden()) return;
    this.editandoOrdenLista.set(false);
    this.errorGestion.set('');
    this.metodoPago.set('efectivo');
    this.montoEfectivo.set('');
    this.montoTarjeta.set('');
    this.montoTransferencia.set('');
    this.formularioCobroAbierto.set(true);
  }

  protected cerrarFormularioCobro(): void {
    if (this.guardandoGestion()) return;
    this.formularioCobroAbierto.set(false);
    this.errorGestion.set('');
  }

  protected cobrarOrden(): void {
    const orden = this.ordenSeleccionada();
    if (!orden || !this.puedeCobrarOrden() || this.guardandoGestion()) return;
    const payload: { metodo_pago: MetodoPagoServicio; monto_efectivo?: number; monto_tarjeta?: number; monto_transferencia?: number } = { metodo_pago: this.metodoPago() };
    if (payload.metodo_pago === 'mixto') {
      payload.monto_efectivo = Number(this.montoEfectivo()) || 0;
      payload.monto_tarjeta = Number(this.montoTarjeta()) || 0;
      payload.monto_transferencia = Number(this.montoTransferencia()) || 0;
      const suma = payload.monto_efectivo + payload.monto_tarjeta + payload.monto_transferencia;
      if (Math.abs(suma - Number(orden.total)) > 0.01) { this.errorGestion.set('Los medios de pago deben sumar el total de la orden.'); return; }
      if ([payload.monto_efectivo, payload.monto_tarjeta, payload.monto_transferencia].filter(v => v > 0).length < 2) { this.errorGestion.set('El pago mixto requiere al menos dos medios de pago.'); return; }
    }
    this.guardandoGestion.set(true); this.errorGestion.set('');
    this.servicio.cobrar(orden.id, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.guardandoGestion.set(false); this.formularioCobroAbierto.set(false); this.mostrarGestion.set(false); this.ordenSeleccionada.set(null); this.aviso.set(r.message ?? 'Orden cobrada y entregada.'); this.cargarOrdenes(); },
      error: e => { this.guardandoGestion.set(false); this.errorGestion.set(e.error?.message ?? 'No se pudo cobrar la orden. Verifica que la caja esté abierta.'); },
    });
  }

  private recargarDetalle(id: number): void {
    this.servicio.obtener(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => {
        if (!r.data) return;
        this.ordenSeleccionada.set(r.data); this.estadoEditado.set(r.data.estado);
        this.tecnicoEditado.set(r.data.tecnico_id ? String(r.data.tecnico_id) : '');
        this.diagnosticoForm.set({ diagnostico: r.data.diagnostico ?? '', trabajo_realizado: r.data.trabajo_realizado ?? '', costo_mano_obra: String(r.data.costo_mano_obra ?? 0), presupuesto: r.data.monto_presupuesto != null ? String(r.data.monto_presupuesto) : '', observaciones: r.data.observaciones ?? '' });
      },
      error: e => this.errorGestion.set(e.error?.message ?? 'No se pudo actualizar el detalle.'),
    });
  }

  protected limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroEstado.set('');
    this.filtroPrioridad.set('');
    this.filtroTecnico.set('');
    this.filtroFechaDesde.set('');
    this.filtroFechaHasta.set('');
  }
  protected nombreCliente(o: OrdenServicio): string { return [o.cliente_nombre, o.cliente_apellido].filter(Boolean).join(' ') || 'Sin cliente registrado'; }
  protected formatoPrecio(v: number | string | null | undefined): string { return Number(v ?? 0).toFixed(2); }
  protected formatoFecha(v: string | null | undefined): string { return v ? new Date(v).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'; }
  protected etiquetaEstado(e: EstadoServicio): string {
    const labels: Record<EstadoServicio, string> = { recibido: 'Recibido', diagnostico: 'Diagnóstico', presupuesto: 'Presupuesto', aprobado: 'Aprobado', en_reparacion: 'En reparación', esperando_repuesto: 'Esperando repuesto', revision_final: 'Revisión final', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelado' };
    return labels[e] ?? e;
  }
  protected etiquetaPrioridad(p: PrioridadServicio): string {
    const labels: Record<PrioridadServicio, string> = { baja: 'Baja', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
    return labels[p] ?? p;
  }
  protected puedeAgregarRepuestos(): boolean {
    const o = this.ordenSeleccionada();
    return this.puedeGestionar() && !!o && ['diagnostico', 'presupuesto', 'en_reparacion', 'esperando_repuesto'].includes(o.estado);
  }
  protected opcionesEstado(): EstadoServicio[] {
    const estado = this.ordenSeleccionada()?.estado;
    const transiciones: Record<EstadoServicio, EstadoServicio[]> = {
      recibido: ['diagnostico', 'cancelado'],
      diagnostico: ['presupuesto', 'en_reparacion', 'esperando_repuesto', 'cancelado'],
      presupuesto: ['aprobado', 'diagnostico', 'cancelado'],
      aprobado: ['en_reparacion', 'cancelado'],
      en_reparacion: ['esperando_repuesto', 'revision_final', 'listo'],
      esperando_repuesto: ['en_reparacion', 'revision_final'],
      revision_final: ['listo', 'en_reparacion'],
      listo: [],
      entregado: [],
      cancelado: [],
    };
    return estado ? transiciones[estado] : [];
  }

  protected puedeAbrirGestion(orden: OrdenServicio): boolean {
    if (this.auth.tieneRol('admin')) return true;
    if (this.auth.tieneRol('tecnico')) {
      const tecnicoOrden = orden.tecnico_id != null ? Number(orden.tecnico_id) : null;
      const usuarioActual = this.auth.usuario()?.id != null ? Number(this.auth.usuario()?.id) : null;
      return tecnicoOrden !== null && usuarioActual !== null && tecnicoOrden === usuarioActual;
    }
    return this.auth.tieneRol('ventas') && orden.estado === 'listo' && !orden.cobrado;
  }

  protected puedeActualizarOrden(): boolean {
    const o = this.ordenSeleccionada();
    return !!o && !['entregado', 'cancelado'].includes(o.estado);
  }
  protected puedeCobrarOrden(): boolean {
    const o = this.ordenSeleccionada();
    return this.puedeCobrar() && !!o && o.estado === 'listo' && !o.cobrado;
  }
  private normalizar(t: string | null | undefined): string {
    return (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  }
}
