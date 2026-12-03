import {

  Component,

  DestroyRef,

  OnInit,

  computed,

  inject,

  signal,

} from '@angular/core';

import { CommonModule } from '@angular/common';

import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { Observable } from 'rxjs';



import { AuthService } from '../../core/services/auth.service';

import type { ApiResponse } from '../../core/models/auth.models';

import { InventarioService } from '../../core/services/inventario.service';

import type {

  AjusteInventarioPayload,

  AlertaInventario,

  CambiarEstadoUnidadPayload,

  EntradaCantidadPayload,

  EntradaUnidadPayload,

  EstadoUnidad,

  MovimientoInventario,

  SalidaCantidadPayload,

  SalidaUnidadPayload,

  StockInventario,

  TipoMovimiento,

  UnidadFisica,

} from '../../core/models/inventario.models';



type VistaInventario = 'existencias' | 'unidades' | 'movimientos' | 'alertas';

type OperacionInventario = 'entrada' | 'salida' | 'ajuste' | null;



@Component({

  selector: 'app-inventario',

  standalone: true,

  imports: [CommonModule, FormsModule, RouterLink],

  templateUrl: './inventario.html',

  styleUrl: './inventario.scss',

})

export class Inventario implements OnInit {

  private readonly inventarioSvc = inject(InventarioService);

  private readonly auth = inject(AuthService);

  private readonly destroyRef = inject(DestroyRef);



  protected readonly vista = signal<VistaInventario>('existencias');



  protected readonly existencias = signal<StockInventario[]>([]);

  protected readonly unidades = signal<UnidadFisica[]>([]);

  protected readonly movimientos = signal<MovimientoInventario[]>([]);

  protected readonly alertas = signal<AlertaInventario[]>([]);



  protected readonly cargandoExistencias = signal(false);

  protected readonly cargandoUnidades = signal(false);

  protected readonly cargandoMovimientos = signal(false);

  protected readonly cargandoAlertas = signal(false);



  protected readonly error = signal('');

  protected readonly aviso = signal('');

  protected readonly errorModal = signal('');

  protected readonly guardando = signal(false);

  protected readonly cambiandoUnidadId = signal<number | null>(null);



  protected readonly modalOperacion = signal<OperacionInventario>(null);

  protected readonly modalEstado = signal(false);

  protected readonly modalImei = signal(false);

  protected readonly unidadImeiSeleccionada = signal<UnidadFisica | null>(null);

  protected imeiForm = '';

  private readonly varianteOperacionId = signal<number | null>(null);



  protected readonly puedeGestionar = computed(() =>

    this.auth.tieneRol('admin', 'almacen'),

  );



  protected readonly puedeCambiarEstadoUnidad = computed(() =>

    this.auth.tieneRol('admin', 'almacen', 'tecnico'),

  );



  protected readonly esTecnico = computed(() =>

    this.auth.tieneRol('tecnico'),

  );



  protected busqueda = '';

  protected filtroTipo = '';

  protected filtroEstadoUnidad = '';

  protected filtroMovimiento = '';



  private readonly busquedaSignal = signal('');

  private readonly tipoSignal = signal('');

  private readonly estadoUnidadSignal = signal('');

  private readonly movimientoSignal = signal('');



  protected form = this.formularioVacio();

  protected formEstado: EstadoUnidad = 'disponible';

  protected motivoEstado = '';



  protected readonly varianteSeleccionada = computed(() => {

    const id = this.varianteOperacionId();

    return id === null

      ? null

      : this.existencias().find((item) => item.variante_id === id) ?? null;

  });



  protected readonly existenciasFiltradas = computed(() => {

    const texto = this.normalizar(this.busquedaSignal());

    const tipo = this.tipoSignal();



    return this.existencias().filter((item) => {

      if (tipo && item.tipo !== tipo) {

        return false;

      }



      if (!texto) {

        return true;

      }



      return this.normalizar(

        `${item.producto} ${item.sku} ${item.tipo}`,

      ).includes(texto);

    });

  });



  protected readonly unidadesFiltradas = computed(() => {

    const texto = this.normalizar(this.busquedaSignal());

    const estado = this.estadoUnidadSignal();



    return this.unidades().filter((unidad) => {

      if (estado && unidad.estado !== estado) {

        return false;

      }



      if (!texto) {

        return true;

      }



      return this.normalizar(

        `${unidad.producto} ${unidad.sku} ${unidad.identificador} ${unidad.tipo_identificador}`,

      ).includes(texto);

    });

  });



  protected readonly movimientosFiltrados = computed(() => {

    const texto = this.normalizar(this.busquedaSignal());

    const tipo = this.movimientoSignal();



    return this.movimientos().filter((movimiento) => {

      if (tipo && movimiento.tipo !== tipo) {

        return false;

      }



      if (!texto) {

        return true;

      }



      return this.normalizar(

        `${movimiento.producto} ${movimiento.sku ?? ''} ${movimiento.motivo ?? ''} ${movimiento.usuario_nombre ?? ''}`,

      ).includes(texto);

    });

  });



  protected readonly stockTotal = computed(() =>

    this.existencias().reduce((total, item) => total + Number(item.stock || 0), 0),

  );



  protected readonly totalUnidadesDisponibles = computed(() =>

    this.unidades().filter((unidad) => unidad.estado === 'disponible').length,

  );



  protected readonly totalAlertas = computed(() => this.alertas().length);



  ngOnInit(): void {

    this.cargarTodo();

  }



  protected cargarTodo(): void {

    this.error.set('');

    this.cargarExistencias();

    this.cargarUnidades();

    this.cargarMovimientos();

    this.cargarAlertas();

  }



  protected cargarExistencias(): void {

    this.cargandoExistencias.set(true);

    this.inventarioSvc.listar()

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.existencias.set(res.data ?? []);

          this.cargandoExistencias.set(false);

        },

        error: (err) => {

          this.cargandoExistencias.set(false);

          this.error.set(err.error?.message ?? 'No se pudieron cargar las existencias.');

        },

      });

  }



  protected cargarUnidades(): void {

    this.cargandoUnidades.set(true);

    this.inventarioSvc.listarUnidades()

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.unidades.set(res.data ?? []);

          this.cargandoUnidades.set(false);

        },

        error: (err) => {

          this.cargandoUnidades.set(false);

          this.error.set(err.error?.message ?? 'No se pudieron cargar las unidades físicas.');

        },

      });

  }



  protected cargarMovimientos(): void {

    this.cargandoMovimientos.set(true);

    this.inventarioSvc.listarMovimientos({ limite: 100 })

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.movimientos.set(res.data ?? []);

          this.cargandoMovimientos.set(false);

        },

        error: (err) => {

          this.cargandoMovimientos.set(false);

          this.error.set(err.error?.message ?? 'No se pudieron cargar los movimientos.');

        },

      });

  }



  protected cargarAlertas(): void {

    this.cargandoAlertas.set(true);

    this.inventarioSvc.listarAlertas()

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.alertas.set(res.data ?? []);

          this.cargandoAlertas.set(false);

        },

        error: (err) => {

          this.cargandoAlertas.set(false);

          this.error.set(err.error?.message ?? 'No se pudieron cargar las alertas de stock.');

        },

      });

  }



  protected cambiarVista(vista: VistaInventario): void {

    this.vista.set(vista);

    this.busqueda = '';

    this.busquedaSignal.set('');

    this.error.set('');

  }



  protected actualizarBusqueda(valor: string): void {

    this.busqueda = valor;

    this.busquedaSignal.set(valor);

  }



  protected actualizarTipo(valor: string): void {

    this.filtroTipo = valor;

    this.tipoSignal.set(valor);

  }



  protected actualizarEstadoUnidad(valor: string): void {

    this.filtroEstadoUnidad = valor;

    this.estadoUnidadSignal.set(valor);

  }



  protected actualizarTipoMovimiento(valor: string): void {

    this.filtroMovimiento = valor;

    this.movimientoSignal.set(valor);

  }



  protected limpiarFiltros(): void {

    this.actualizarBusqueda('');

    this.actualizarTipo('');

    this.actualizarEstadoUnidad('');

    this.actualizarTipoMovimiento('');

  }



  protected abrirOperacion(

    operacion: Exclude<OperacionInventario, null>,

    item: StockInventario,

  ): void {

    if (!this.puedeGestionar()) {

      return;

    }



    if (operacion === 'ajuste' && item.tipo === 'iphone') {

      this.error.set('Los iPhone se controlan por unidades individuales; no admiten ajustes por cantidad.');

      return;

    }



    this.error.set('');

    this.aviso.set('');

    this.errorModal.set('');

    this.form = this.formularioVacio();

    this.form.variante_id = item.variante_id;

    this.varianteOperacionId.set(item.variante_id);

    this.modalOperacion.set(operacion);



    if (operacion === 'salida' && item.tipo === 'iphone') {

      this.cargandoUnidadesSalida.set(true);

      this.inventarioSvc.listarUnidades({

        variante_id: item.variante_id,

        estado: 'disponible',

      })

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.unidadesDisponiblesSalida.set(res.data ?? []);

          this.cargandoUnidadesSalida.set(false);

        },

        error: (err) => {

          this.cargandoUnidadesSalida.set(false);

          this.errorModal.set(err.error?.message ?? 'No se pudieron consultar los iPhone disponibles.');

        },

      });

    } else {

      this.unidadesDisponiblesSalida.set([]);

    }

  }



  protected readonly cargandoUnidadesSalida = signal(false);

  protected readonly unidadesDisponiblesSalida = signal<UnidadFisica[]>([]);



  protected cerrarModalOperacion(): void {

    if (this.guardando()) {

      return;

    }

    this.modalOperacion.set(null);

    this.varianteOperacionId.set(null);

    this.errorModal.set('');

  }



  protected guardarOperacion(): void {

    if (!this.puedeGestionar() || !this.modalOperacion() || this.guardando()) {

      return;

    }



    const variante = this.varianteSeleccionada();

    const operacion = this.modalOperacion();



    if (!operacion) {

      return;

    }



    if (!variante) {

      this.errorModal.set('Selecciona una variante válida.');

      return;

    }



    const motivo = this.form.motivo.trim();

    let request$: Observable<ApiResponse<Record<string, unknown>>>;



    if (operacion === 'entrada' && variante.tipo === 'iphone') {

      const identificador = this.form.identificador.trim();



      if (!/^\d{15}$/.test(identificador)) {

        this.errorModal.set('Ingresa un IMEI válido de 15 dígitos.');

        return;

      }



      const precioCompra = this.form.precio_compra;

      if (precioCompra !== null && (!Number.isFinite(Number(precioCompra)) || Number(precioCompra) < 0)) {

        this.errorModal.set('El precio de compra debe ser cero o mayor.');

        return;

      }



      const payload: EntradaUnidadPayload = {

        variante_id: variante.variante_id,

        tipo_identificador: 'imei',

        identificador,

        ...(precioCompra !== null ? { precio_compra: Number(precioCompra) } : {}),

        ...(motivo ? { motivo } : {}),

      };

      request$ = this.inventarioSvc.registrarEntradaUnidad(payload);

    } else if (operacion === 'entrada') {

      const cantidad = Number(this.form.cantidad);

      if (!Number.isInteger(cantidad) || cantidad <= 0) {

        this.errorModal.set('La cantidad de entrada debe ser un entero mayor que cero.');

        return;

      }



      const payload: EntradaCantidadPayload = {

        variante_id: variante.variante_id,

        cantidad,

        ...(motivo ? { motivo } : {}),

      };

      request$ = this.inventarioSvc.registrarEntradaCantidad(payload);

    } else if (operacion === 'salida' && variante.tipo === 'iphone') {

      const identificador = this.form.identificador.trim();

      if (!identificador) {

        this.errorModal.set('Selecciona el IMEI de la unidad que saldrá.');

        return;

      }



      const payload: SalidaUnidadPayload = {

        variante_id: variante.variante_id,

        identificador,

        ...(motivo ? { motivo } : {}),

      };

      request$ = this.inventarioSvc.registrarSalidaUnidad(payload);

    } else if (operacion === 'salida') {

      const cantidad = Number(this.form.cantidad);

      if (!Number.isInteger(cantidad) || cantidad <= 0) {

        this.errorModal.set('La cantidad de salida debe ser un entero mayor que cero.');

        return;

      }

      if (cantidad > Number(variante.stock)) {

        this.errorModal.set('La cantidad de salida supera el stock disponible.');

        return;

      }



      const payload: SalidaCantidadPayload = {

        variante_id: variante.variante_id,

        cantidad,

        ...(motivo ? { motivo } : {}),

      };

      request$ = this.inventarioSvc.registrarSalidaCantidad(payload);

    } else {

      const cantidadReal = Number(this.form.cantidad_real);

      if (!Number.isInteger(cantidadReal) || cantidadReal < 0) {

        this.errorModal.set('El stock real debe ser un entero mayor o igual a cero.');

        return;

      }

      if (cantidadReal === Number(variante.stock)) {

        this.errorModal.set('El stock real coincide con el actual. No hay nada que ajustar.');

        return;

      }



      const payload: AjusteInventarioPayload = {

        variante_id: variante.variante_id,

        cantidad_real: cantidadReal,

        ...(motivo ? { motivo } : {}),

      };

      request$ = this.inventarioSvc.ajustar(payload);

    }



    this.guardando.set(true);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({

      next: (res) => {

        this.guardando.set(false);

        this.modalOperacion.set(null);

        this.varianteOperacionId.set(null);

        this.aviso.set(res.message ?? 'Operación de inventario registrada correctamente.');

        this.cargarTodo();

      },

      error: (err) => {

        this.guardando.set(false);

        this.errorModal.set(err.error?.message ?? 'No se pudo registrar la operación.');

      },

    });

  }



  protected abrirCambioEstado(unidad: UnidadFisica): void {

    if (!this.puedeCambiarEstadoUnidad()) {

      return;

    }



    if (this.esTecnico() && unidad.estado !== 'disponible') {

      this.error.set('El técnico únicamente puede enviar unidades disponibles a servicio.');

      return;

    }



    this.unidadSeleccionada.set(unidad);

    this.formEstado = this.esTecnico() ? 'en_servicio' : unidad.estado;

    this.motivoEstado = '';

    this.errorModal.set('');

    this.modalEstado.set(true);

  }



  protected readonly unidadSeleccionada = signal<UnidadFisica | null>(null);



  protected cerrarModalEstado(): void {

    if (this.guardando()) {

      return;

    }

    this.modalEstado.set(false);

    this.unidadSeleccionada.set(null);

    this.errorModal.set('');

  }



  protected guardarEstadoUnidad(): void {

    const unidad = this.unidadSeleccionada();



    if (!unidad || !this.puedeCambiarEstadoUnidad() || this.guardando()) {

      return;

    }



    if (this.esTecnico() && this.formEstado !== 'en_servicio') {

      this.errorModal.set('El rol técnico solo puede cambiar el estado a «En servicio».');

      return;

    }



    if (this.formEstado === unidad.estado) {

      this.errorModal.set('Selecciona un estado diferente al actual.');

      return;

    }



    const payload: CambiarEstadoUnidadPayload = {

      estado: this.formEstado,

      ...(this.motivoEstado.trim() ? { motivo: this.motivoEstado.trim() } : {}),

    };



    this.guardando.set(true);

    this.cambiandoUnidadId.set(unidad.id);

    this.inventarioSvc.cambiarEstadoUnidad(unidad.id, payload)

      .pipe(takeUntilDestroyed(this.destroyRef))

      .subscribe({

        next: (res) => {

          this.guardando.set(false);

          this.cambiandoUnidadId.set(null);

          this.modalEstado.set(false);

          this.unidadSeleccionada.set(null);

          this.aviso.set(res.message ?? 'Estado de la unidad actualizado.');

          this.cargarTodo();

        },

        error: (err) => {

          this.guardando.set(false);

          this.cambiandoUnidadId.set(null);

          this.errorModal.set(err.error?.message ?? 'No se pudo cambiar el estado de la unidad.');

        },

      });

  }



  protected abrirEdicionImei(unidad: UnidadFisica): void {

    if (!this.puedeGestionar()) {
      return;
    }

    if (unidad.tipo_identificador !== 'imei') {
      this.error.set('Solo se pueden editar unidades con identificador IMEI.');
      return;
    }

    if (unidad.estado !== 'disponible') {
      this.error.set('Por seguridad, solo puedes corregir el IMEI de teléfonos disponibles.');
      return;
    }

    this.error.set('');
    this.errorModal.set('');
    this.unidadImeiSeleccionada.set(unidad);
    this.imeiForm = unidad.identificador;
    this.modalImei.set(true);

  }


  protected cerrarModalImei(): void {

    if (this.guardando()) {
      return;
    }

    this.modalImei.set(false);
    this.unidadImeiSeleccionada.set(null);
    this.imeiForm = '';
    this.errorModal.set('');

  }


  protected guardarImei(): void {

    const unidad = this.unidadImeiSeleccionada();

    if (!unidad || !this.puedeGestionar() || this.guardando()) {
      return;
    }

    const identificador = this.imeiForm.trim();

    if (!/^\d{15}$/.test(identificador)) {
      this.errorModal.set('El IMEI debe contener exactamente 15 dígitos.');
      return;
    }

    if (identificador === unidad.identificador) {
      this.errorModal.set('El nuevo IMEI es igual al actual. No hay cambios que guardar.');
      return;
    }

    this.guardando.set(true);

    this.inventarioSvc.actualizarImeiUnidad(unidad.id, identificador)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          this.modalImei.set(false);
          this.unidadImeiSeleccionada.set(null);
          this.imeiForm = '';
          this.errorModal.set('');
          this.aviso.set(res.message ?? 'IMEI actualizado correctamente.');
          this.cargarUnidades();
        },
        error: (err) => {
          this.guardando.set(false);
          this.errorModal.set(
            err.error?.message ?? 'No se pudo actualizar el IMEI. Verifica que no esté registrado en otro teléfono.',
          );
        },
      });

  }


  protected cerrarAviso(): void {

    this.aviso.set('');

  }



  protected buscarExistencia(varianteId: number): StockInventario | null {

    return this.existencias().find((item) => item.variante_id === varianteId) ?? null;

  }



  protected identificadorMovimiento(movimiento: MovimientoInventario): string {

    if (!movimiento.unidad_fisica_id) {

      return '—';

    }



    return this.unidades().find(

      (unidad) => unidad.id === movimiento.unidad_fisica_id,

    )?.identificador ?? `Unidad #${movimiento.unidad_fisica_id}`;

  }



  protected stockBajo(item: StockInventario): boolean {

    return Number(item.stock) <= Number(item.stock_minimo);

  }



  protected tipoProducto(tipo: string): string {

    if (tipo === 'iphone') return 'iPhone';

    if (tipo === 'repuesto') return 'Repuesto';

    return 'Accesorio';

  }



  protected estadoUnidadLabel(estado: EstadoUnidad): string {

    const labels: Record<EstadoUnidad, string> = {

      disponible: 'Disponible',

      vendido: 'Vendido',

      en_servicio: 'En servicio',

      dado_de_baja: 'Dado de baja',

    };

    return labels[estado];

  }



  protected tipoMovimientoLabel(tipo: TipoMovimiento): string {

    const labels: Record<TipoMovimiento, string> = {

      entrada: 'Entrada',

      salida: 'Salida',

      ajuste: 'Ajuste',

    };

    return labels[tipo];

  }



  protected formatoFecha(fecha: string): string {

    if (!fecha) return '—';

    const parsed = new Date(fecha);

    return Number.isNaN(parsed.getTime())

      ? '—'

      : parsed.toLocaleString('es-PE', {

          dateStyle: 'short',

          timeStyle: 'short',

        });

  }



  protected formatoPrecio(precio: number | string | null): string {

    if (precio === null || precio === undefined || precio === '') return '—';

    return Number(precio).toFixed(2);

  }



  protected refrescarVista(): void {

    if (this.vista() === 'existencias') this.cargarExistencias();

    if (this.vista() === 'unidades') this.cargarUnidades();

    if (this.vista() === 'movimientos') this.cargarMovimientos();

    if (this.vista() === 'alertas') this.cargarAlertas();

  }



  private formularioVacio() {

    return {

      variante_id: 0,

      cantidad: 1,

      cantidad_real: 0,

      tipo_identificador: 'imei' as const,

      identificador: '',

      precio_compra: null as number | null,

      motivo: '',

    };

  }



  private normalizar(texto: string): string {

    return texto

      .normalize('NFD')

      .replace(/[\u0300-\u036f]/g, '')

      .toLocaleLowerCase();

  }

}
