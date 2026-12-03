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

import { AuthService } from '../../core/services/auth.service';
import { ModelosService } from '../../core/services/modelos.service';
import type { ModeloPayload } from '../../core/services/modelos.service';
import type { ModeloIphone } from '../../core/models/producto.models';

type ModoFormulario = 'crear' | 'editar' | null;

@Component({
  selector: 'app-modelos',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './modelos.html',
  styleUrl: './modelos.scss',
})
export class Modelos implements OnInit {
  private readonly servicio = inject(ModelosService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly anioActual = new Date().getFullYear();

  protected readonly modelos = signal<ModeloIphone[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly aviso = signal('');
  protected readonly guardando = signal(false);
  protected readonly cambiandoId = signal<number | null>(null);

  protected readonly modal = signal<ModoFormulario>(null);
  protected readonly errorModal = signal('');

  protected readonly puedeEditar = computed(() =>
    this.auth.tieneRol('admin', 'almacen')
  );

  protected busqueda = '';
  protected filtroEstado = '';

  protected form: ModeloPayload = {
    nombre: '',
    anio: null,
  };

  private editandoId: number | null = null;

  private readonly busquedaTermino = signal('');
  private readonly estadoTermino = signal('');

  protected readonly modelosFiltrados = computed(() => {
    const texto = this.busquedaTermino();
    const estado = this.estadoTermino();

    return this.modelos().filter((modelo) => {
      if (estado !== '' && modelo.activo !== (estado === 'true')) {
        return false;
      }

      if (!texto) {
        return true;
      }

      return this.normalizar(
        `${modelo.nombre} ${modelo.anio ?? ''}`
      ).includes(texto);
    });
  });

  protected readonly totalActivos = computed(() =>
    this.modelos().filter((modelo) => modelo.activo).length
  );

  protected readonly totalInactivos = computed(() =>
    this.modelos().filter((modelo) => !modelo.activo).length
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set('');

    this.servicio
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.modelos.set(res.data ?? []);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(
            err.error?.message ?? 'No se pudieron cargar los modelos.'
          );
          this.cargando.set(false);
        },
      });
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda = valor;
    this.busquedaTermino.set(this.normalizar(valor.trim()));
  }

  protected actualizarFiltro(valor: string): void {
    this.filtroEstado = valor;
    this.estadoTermino.set(valor);
  }

  protected limpiarFiltros(): void {
    this.actualizarBusqueda('');
    this.actualizarFiltro('');
  }

  protected cerrarAviso(): void {
    this.aviso.set('');
  }

  protected abrirCrear(): void {
    if (!this.puedeEditar()) {
      return;
    }

    this.form = {
      nombre: '',
      anio: null,
    };

    this.editandoId = null;
    this.errorModal.set('');
    this.aviso.set('');
    this.modal.set('crear');
  }

  protected abrirEditar(modelo: ModeloIphone): void {
    if (!this.puedeEditar()) {
      return;
    }

    this.editandoId = modelo.id;
    this.form = {
      nombre: modelo.nombre,
      anio: modelo.anio ?? null,
    };

    this.errorModal.set('');
    this.aviso.set('');
    this.modal.set('editar');
  }

  protected cerrarModal(): void {
    if (this.guardando()) {
      return;
    }

    this.modal.set(null);
    this.errorModal.set('');
  }

  protected guardar(): void {
    if (!this.puedeEditar() || this.guardando()) {
      return;
    }

    this.errorModal.set('');

    const nombre = this.form.nombre.trim();
    const anioIngresado = this.form.anio;
    const anio =
      anioIngresado === null || anioIngresado === undefined ||
      String(anioIngresado).trim() === ''
        ? null
        : Number(anioIngresado);

    if (!nombre) {
      this.errorModal.set('Ingresa el nombre del modelo.');
      return;
    }

    if (
      anio !== null &&
      (!Number.isInteger(anio) ||
        anio < 2007 ||
        anio > this.anioActual + 1)
    ) {
      this.errorModal.set(
        `El año debe estar entre 2007 y ${this.anioActual + 1}, o dejarse vacío.`
      );
      return;
    }

    const nombreNormalizado = this.normalizar(nombre);
    const duplicado = this.modelos().some(
      (modelo) =>
        this.normalizar(modelo.nombre) === nombreNormalizado &&
        modelo.id !== this.editandoId
    );

    if (duplicado) {
      this.errorModal.set('Ya existe un modelo con ese nombre.');
      return;
    }

    const payload: ModeloPayload = { nombre, anio };

    const esEdicion =
      this.modal() === 'editar' && this.editandoId !== null;

    const request$ = esEdicion
      ? this.servicio.editar(this.editandoId as number, payload)
      : this.servicio.crear(payload);

    this.guardando.set(true);

    request$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.guardando.set(false);
          this.modal.set(null);
          this.aviso.set(
            res.message ?? 'Modelo guardado correctamente.'
          );
          this.cargar();
        },
        error: (err) => {
          this.guardando.set(false);
          this.errorModal.set(
            err.error?.message ?? 'No se pudo guardar el modelo.'
          );
        },
      });
  }

  protected cambiarEstado(modelo: ModeloIphone): void {
    if (!this.puedeEditar() || this.cambiandoId() !== null) {
      return;
    }

    const accion = modelo.activo ? 'desactivar' : 'activar';
    const confirmado = window.confirm(
      `¿Deseas ${accion} el modelo «${modelo.nombre}»?`
    );

    if (!confirmado) {
      return;
    }

    this.cambiandoId.set(modelo.id);
    this.error.set('');
    this.aviso.set('');

    this.servicio
      .cambiarEstado(modelo.id, !modelo.activo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.cambiandoId.set(null);
          this.aviso.set(
            res.message ?? 'Estado del modelo actualizado correctamente.'
          );
          this.cargar();
        },
        error: (err) => {
          this.cambiandoId.set(null);
          this.error.set(
            err.error?.message ?? 'No se pudo cambiar el estado del modelo.'
          );
        },
      });
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase();
  }
}
