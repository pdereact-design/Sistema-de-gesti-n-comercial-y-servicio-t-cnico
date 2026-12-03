import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CategoriasService } from '../../core/services/categorias.service';
import { AuthService } from '../../core/services/auth.service';
import type { Categoria } from '../../core/models/producto.models';

type ModoFormulario = 'crear' | 'editar' | null;

@Component({
  selector: 'app-categorias',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './categorias.html',
  styleUrl: './categorias.scss',
})
export class Categorias implements OnInit {
  private readonly servicio = inject(CategoriasService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly aviso = signal('');
  protected readonly guardando = signal(false);
  protected readonly cambiandoId = signal<number | null>(null);
  protected readonly modal = signal<ModoFormulario>(null);
  protected readonly errorModal = signal('');
  protected readonly puedeEditar = computed(() => this.auth.tieneRol('admin', 'almacen'));

  protected busqueda = '';
  protected filtroEstado = '';
  protected form = { nombre: '', descripcion: '' };
  private editandoId: number | null = null;

  protected readonly categoriasFiltradas = computed(() => {
    const texto = this.busquedaTermino().trim();
    const estado = this.estadoTermino();
    return this.categorias().filter(c => {
      if (estado !== '' && c.activo !== (estado === 'true')) return false;
      if (!texto) return true;
      return this.normalizar(`${c.nombre} ${c.descripcion ?? ''}`).includes(texto);
    });
  });
  private readonly busquedaTermino = signal('');
  private readonly estadoTermino = signal('');

  protected totalActivas = computed(() => this.categorias().filter(c => c.activo).length);
  protected totalInactivas = computed(() => this.categorias().filter(c => !c.activo).length);

  ngOnInit(): void { this.cargar(); }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda = valor;
    this.busquedaTermino.set(this.normalizar(valor));
  }

  protected actualizarFiltro(valor: string): void {
    this.filtroEstado = valor;
    this.estadoTermino.set(valor);
  }

  protected limpiarFiltros(): void {
    this.actualizarBusqueda('');
    this.actualizarFiltro('');
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.categorias.set(res.data ?? []);
        this.cargando.set(false);
      },
      error: err => {
        this.error.set(err.error?.message ?? 'No se pudieron cargar las categorías.');
        this.cargando.set(false);
      },
    });
  }

  protected abrirCrear(): void {
    if (!this.puedeEditar()) return;
    this.form = { nombre: '', descripcion: '' };
    this.editandoId = null;
    this.errorModal.set('');
    this.modal.set('crear');
  }

  protected abrirEditar(c: Categoria): void {
    if (!this.puedeEditar()) return;
    this.editandoId = c.id;
    this.form = { nombre: c.nombre, descripcion: c.descripcion ?? '' };
    this.errorModal.set('');
    this.modal.set('editar');
  }

  protected cerrarModal(): void {
    if (this.guardando()) return;
    this.modal.set(null);
  }

  protected guardar(): void {
    if (!this.puedeEditar() || this.guardando()) return;
    this.errorModal.set('');
    const nombre = this.form.nombre.trim();
    const descripcion = this.form.descripcion.trim();
    if (!nombre) {
      this.errorModal.set('Ingresa un nombre para la categoría.');
      return;
    }
    if (this.categorias().some(c => c.nombre.trim().toLocaleLowerCase() === nombre.toLocaleLowerCase() && c.id !== this.editandoId)) {
      this.errorModal.set('Ya existe una categoría con ese nombre.');
      return;
    }
    const request$ = this.modal() === 'editar' && this.editandoId !== null
      ? this.servicio.editar(this.editandoId, { nombre, descripcion })
      : this.servicio.crear({ nombre, descripcion });
    this.guardando.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.guardando.set(false);
        this.modal.set(null);
        this.aviso.set(res.message ?? 'Categoría guardada correctamente.');
        this.cargar();
      },
      error: err => {
        this.guardando.set(false);
        this.errorModal.set(err.error?.message ?? 'No se pudo guardar la categoría.');
      },
    });
  }

  protected cambiarEstado(c: Categoria): void {
    if (!this.puedeEditar() || this.cambiandoId() !== null) return;
    const accion = c.activo ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Deseas ${accion} la categoría «${c.nombre}»?`)) return;
    this.cambiandoId.set(c.id);
    this.error.set('');
    this.servicio.cambiarEstado(c.id, !c.activo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.cambiandoId.set(null);
          this.aviso.set(res.message ?? 'Estado actualizado.');
          this.cargar();
        },
        error: err => {
          this.cambiandoId.set(null);
          this.error.set(err.error?.message ?? 'No se pudo cambiar el estado.');
        },
      });
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  }
}
