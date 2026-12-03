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
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { CajaService } from '../../core/services/caja.service';
import type {
  MedioPagoCaja,
  MovimientoCaja,
  SesionCaja,
  SesionCajaDetalle,
  TipoMovimientoCaja,
} from '../../core/models/caja.models';

type PestanaCaja = 'actual' | 'historial';
type ModalCaja = 'abrir' | 'movimiento' | 'cerrar' | null;
type FiltroMedioPago = '' | MedioPagoCaja;
type FiltroTipoMovimiento = '' | TipoMovimientoCaja;

interface ResumenMedioPago {
  medio: MedioPagoCaja;
  etiqueta: string;
  ingresos: number;
  egresos: number;
  neto: number;
}

@Component({
  selector: 'app-caja',
  imports: [CommonModule, FormsModule],
  templateUrl: './caja.html',
  styleUrl: './caja.scss',
})
export class Caja implements OnInit {
  private readonly cajaService = inject(CajaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pestana = signal<PestanaCaja>('actual');
  protected readonly sesion = signal<SesionCaja | null>(null);
  protected readonly movimientos = signal<MovimientoCaja[]>([]);
  protected readonly sesiones = signal<SesionCaja[]>([]);
  protected readonly detalleSeleccionado = signal<SesionCajaDetalle | null>(null);

  protected readonly cargando = signal(false);
  protected readonly cargandoHistorial = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly errorModal = signal('');
  protected readonly mensajeExito = signal('');
  protected readonly modal = signal<ModalCaja>(null);

  protected readonly filtroMedioPago = signal<FiltroMedioPago>('');
  protected readonly filtroTipo = signal<FiltroTipoMovimiento>('');

  protected readonly opcionesMedioPago: {
    value: MedioPagoCaja;
    label: string;
  }[] = [
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'tarjeta', label: 'Tarjeta' },
    { value: 'transferencia', label: 'Transferencia' },
  ];

  protected filtroEstado: '' | 'abierta' | 'cerrada' = '';

  protected formAbrir = {
    monto_apertura: 0,
    observaciones: '',
  };

  protected formMovimiento: {
    tipo: TipoMovimientoCaja;
    medio_pago: MedioPagoCaja;
    monto: number;
    concepto: string;
  } = {
    tipo: 'ingreso',
    medio_pago: 'efectivo',
    monto: 0,
    concepto: '',
  };

  protected formCerrar = {
    monto_cierre: 0,
    observaciones: '',
  };

  protected readonly ingresosEfectivo = computed(() =>
    this.sumarMovimientos(this.movimientos(), 'ingreso', 'efectivo'),
  );

  protected readonly egresosEfectivo = computed(() =>
    this.sumarMovimientos(this.movimientos(), 'egreso', 'efectivo'),
  );

  protected readonly montoEsperado = computed(() => {
    const actual = this.sesion();
    if (!actual) return 0;

    // El backend es la fuente de verdad del efectivo esperado.
    return Number(
      actual.monto_esperado_actual ??
      actual.monto_esperado ??
      actual.monto_apertura ??
      0,
    );
  });

  protected readonly resumenMediosPago = computed(() =>
    this.crearResumenMediosPago(this.movimientos()),
  );

  protected readonly movimientosFiltrados = computed(() => {
    const tipo = this.filtroTipo();
    const medio = this.filtroMedioPago();

    return this.movimientos().filter((movimiento) => {
      const coincideTipo = !tipo || movimiento.tipo === tipo;
      const coincideMedio =
        !medio || this.normalizarMedioPago(movimiento.medio_pago) === medio;

      return coincideTipo && coincideMedio;
    });
  });

  ngOnInit(): void {
    this.cargarSesionActiva();
    this.cargarSesiones();
  }

  protected recargar(): void {
    this.mensajeExito.set('');
    this.cargarSesionActiva();
    this.cargarSesiones();
  }

  private cargarSesionActiva(): void {
    this.cargando.set(true);
    this.error.set('');

    this.cajaService
      .obtenerSesionActiva()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          const sesion = respuesta.data ?? null;
          this.sesion.set(sesion);
          this.cargando.set(false);

          if (sesion) {
            this.cargarMovimientos(sesion.id);
          } else {
            this.movimientos.set([]);
          }
        },
        error: (error: HttpErrorResponse) => {
          this.cargando.set(false);

          // El backend responde 404 cuando el usuario todavía no abrió caja.
          if (error.status === 404) {
            this.sesion.set(null);
            this.movimientos.set([]);
            this.error.set('');
            return;
          }

          this.sesion.set(null);
          this.movimientos.set([]);
          this.error.set(
            error.error?.message ?? 'No se pudo consultar la sesión de caja.',
          );
        },
      });
  }

  private cargarMovimientos(sesionId: number): void {
    // El detalle de sesión devuelve los movimientos de esa sesión con su medio de pago.
    this.cajaService
      .obtenerSesion(sesionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.movimientos.set(respuesta.data?.movimientos ?? []);
        },
        error: (error: HttpErrorResponse) => {
          this.movimientos.set([]);
          this.error.set(
            error.error?.message ?? 'No se pudieron cargar los movimientos.',
          );
        },
      });
  }

  protected cargarSesiones(): void {
    this.cargandoHistorial.set(true);

    this.cajaService
      .listarSesiones({
        estado: this.filtroEstado || undefined,
        limite: 100,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.sesiones.set(respuesta.data ?? []);
          this.cargandoHistorial.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.cargandoHistorial.set(false);
          this.error.set(
            error.error?.message ?? 'No se pudo cargar el historial de caja.',
          );
        },
      });
  }

  protected cambiarPestana(pestana: PestanaCaja): void {
    this.pestana.set(pestana);
    this.mensajeExito.set('');

    if (pestana === 'historial') {
      this.cargarSesiones();
    }
  }

  protected abrirModal(tipo: Exclude<ModalCaja, null>): void {
    this.errorModal.set('');

    if (tipo === 'abrir') {
      this.formAbrir = { monto_apertura: 0, observaciones: '' };
    }

    if (tipo === 'movimiento') {
      this.formMovimiento = {
        tipo: 'ingreso',
        medio_pago: 'efectivo',
        monto: 0,
        concepto: '',
      };
    }

    if (tipo === 'cerrar') {
      this.formCerrar = {
        monto_cierre: this.montoEsperado(),
        observaciones: '',
      };
    }

    this.modal.set(tipo);
  }

  protected cerrarModal(): void {
    if (this.guardando()) return;
    this.modal.set(null);
    this.errorModal.set('');
  }

  protected abrirCaja(): void {
    const monto = Number(this.formAbrir.monto_apertura);

    if (!Number.isFinite(monto) || monto < 0) {
      this.errorModal.set('Ingresa un monto de apertura válido.');
      return;
    }

    this.guardando.set(true);
    this.errorModal.set('');

    this.cajaService
      .abrirSesion({
        monto_apertura: monto,
        observaciones: this.formAbrir.observaciones.trim() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.guardando.set(false);
          this.modal.set(null);
          this.mensajeExito.set(
            respuesta.message ?? 'La sesión de caja se abrió correctamente.',
          );
          this.cargarSesionActiva();
          this.cargarSesiones();
        },
        error: (error: HttpErrorResponse) => {
          this.guardando.set(false);
          this.errorModal.set(
            error.error?.message ?? 'No se pudo abrir la sesión de caja.',
          );
        },
      });
  }

  protected guardarMovimiento(): void {
    const monto = Number(this.formMovimiento.monto);
    const concepto = this.formMovimiento.concepto.trim();

    if (!Number.isFinite(monto) || monto <= 0) {
      this.errorModal.set('El monto debe ser mayor a cero.');
      return;
    }

    if (!concepto) {
      this.errorModal.set('Escribe el concepto del movimiento.');
      return;
    }

    this.guardando.set(true);
    this.errorModal.set('');

    this.cajaService
      .registrarMovimiento({
        tipo: this.formMovimiento.tipo,
        medio_pago: this.formMovimiento.medio_pago,
        monto,
        concepto,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.guardando.set(false);
          this.modal.set(null);
          this.mensajeExito.set(
            respuesta.message ?? 'Movimiento registrado correctamente.',
          );

          const sesionId = this.sesion()?.id;
          if (sesionId) {
            this.cargarMovimientos(sesionId);
          }
          this.cargarSesionActiva();
        },
        error: (error: HttpErrorResponse) => {
          this.guardando.set(false);
          this.errorModal.set(
            error.error?.message ?? 'No se pudo registrar el movimiento.',
          );
        },
      });
  }

  protected cerrarCaja(): void {
    const monto = Number(this.formCerrar.monto_cierre);

    if (!Number.isFinite(monto) || monto < 0) {
      this.errorModal.set('Ingresa un monto de cierre válido.');
      return;
    }

    this.guardando.set(true);
    this.errorModal.set('');

    this.cajaService
      .cerrarSesion({
        monto_cierre: monto,
        observaciones: this.formCerrar.observaciones.trim() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.guardando.set(false);
          this.modal.set(null);
          this.mensajeExito.set(
            respuesta.message ?? 'La sesión de caja se cerró correctamente.',
          );
          this.cargarSesionActiva();
          this.cargarSesiones();
        },
        error: (error: HttpErrorResponse) => {
          this.guardando.set(false);
          this.errorModal.set(
            error.error?.message ?? 'No se pudo cerrar la sesión de caja.',
          );
        },
      });
  }

  protected verDetalle(sesion: SesionCaja): void {
    this.detalleSeleccionado.set(null);

    this.cajaService
      .obtenerSesion(sesion.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.detalleSeleccionado.set(respuesta.data ?? null);
        },
        error: (error: HttpErrorResponse) => {
          this.error.set(
            error.error?.message ?? 'No se pudo consultar el detalle de la sesión.',
          );
        },
      });
  }

  protected limpiarDetalle(): void {
    this.detalleSeleccionado.set(null);
  }

  protected aplicarFiltroHistorial(): void {
    this.detalleSeleccionado.set(null);
    this.cargarSesiones();
  }

  protected cambiarFiltroMedioPago(valor: string): void {
    if (
      valor === '' ||
      valor === 'efectivo' ||
      valor === 'tarjeta' ||
      valor === 'transferencia'
    ) {
      this.filtroMedioPago.set(valor);
    }
  }

  protected cambiarFiltroTipo(valor: string): void {
    if (valor === '' || valor === 'ingreso' || valor === 'egreso') {
      this.filtroTipo.set(valor);
    }
  }

  protected limpiarFiltrosMovimientos(): void {
    this.filtroMedioPago.set('');
    this.filtroTipo.set('');
  }

  protected resumenDe(movimientos: MovimientoCaja[]): ResumenMedioPago[] {
    return this.crearResumenMediosPago(movimientos);
  }

  protected nombreMedioPago(medio: MedioPagoCaja | null | undefined): string {
    const normalizado = this.normalizarMedioPago(medio);
    return this.opcionesMedioPago.find((opcion) => opcion.value === normalizado)?.label
      ?? 'Efectivo';
  }

  protected claseMedioPago(medio: MedioPagoCaja | null | undefined): string {
    return `caja__payment-badge--${this.normalizarMedioPago(medio)}`;
  }

  protected formatoMonto(valor: number | string | null | undefined): number {
    return Number(valor ?? 0);
  }

  protected trackMovimiento(_: number, movimiento: MovimientoCaja): number {
    return movimiento.id;
  }

  protected mensajeEstado(estado: string): string {
    return estado === 'abierta' ? 'Abierta' : 'Cerrada';
  }

  private sumarMovimientos(
    movimientos: MovimientoCaja[],
    tipo: TipoMovimientoCaja,
    medio: MedioPagoCaja,
  ): number {
    return movimientos
      .filter(
        (movimiento) =>
          movimiento.tipo === tipo &&
          this.normalizarMedioPago(movimiento.medio_pago) === medio,
      )
      .reduce((total, movimiento) => total + Number(movimiento.monto), 0);
  }

  private crearResumenMediosPago(
    movimientos: MovimientoCaja[],
  ): ResumenMedioPago[] {
    return this.opcionesMedioPago.map((opcion) => {
      const ingresos = this.sumarMovimientos(
        movimientos,
        'ingreso',
        opcion.value,
      );
      const egresos = this.sumarMovimientos(
        movimientos,
        'egreso',
        opcion.value,
      );

      return {
        medio: opcion.value,
        etiqueta: opcion.label,
        ingresos,
        egresos,
        neto: ingresos - egresos,
      };
    });
  }

  private normalizarMedioPago(
    medio: MedioPagoCaja | null | undefined,
  ): MedioPagoCaja {
    // Los registros históricos quedaron como efectivo por la migración 009.
    return medio ?? 'efectivo';
  }
}
