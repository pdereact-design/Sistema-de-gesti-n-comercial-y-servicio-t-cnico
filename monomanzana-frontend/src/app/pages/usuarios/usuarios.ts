import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { UsuariosService } from '../../core/services/usuarios.service';
import type { Rol } from '../../core/models/auth.models';
import type {
  CrearUsuarioPayload,
  RolSistema,
  UsuarioPayload,
  UsuarioSistema,
} from '../../core/models/usuario.models';

type ModalUsuario = 'crear' | 'editar' | null;
type FiltroEstado = '' | 'true' | 'false';

interface FormUsuario {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
  rol_id: number | null;
}

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios implements OnInit {
  private readonly servicio = inject(UsuariosService);
  protected readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly usuarios = signal<UsuarioSistema[]>([]);
  protected readonly roles = signal<RolSistema[]>([]);
  protected readonly cargando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly cambiandoId = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly errorModal = signal('');
  protected readonly aviso = signal('');
  protected readonly modal = signal<ModalUsuario>(null);
  protected readonly busqueda = signal('');
  protected readonly filtroEstado = signal<FiltroEstado>('');

  protected form: FormUsuario = this.formularioVacio();
  private editandoId: number | null = null;

  protected readonly usuariosFiltrados = computed(() => {
    const estado = this.filtroEstado();
    const texto = this.busqueda().trim().toLocaleLowerCase('es');

    return this.usuarios().filter((usuario) => {
      const coincideEstado = estado === '' || usuario.activo === (estado === 'true');
      const datos = `${usuario.nombre} ${usuario.apellido} ${usuario.email}`.toLocaleLowerCase('es');
      return coincideEstado && (!texto || datos.includes(texto));
    });
  });

  protected readonly totalActivos = computed(() =>
    this.usuarios().filter((usuario) => usuario.activo).length,
  );

  protected readonly totalInactivos = computed(() =>
    this.usuarios().filter((usuario) => !usuario.activo).length,
  );

  protected readonly esEdicion = computed(() => this.modal() === 'editar');

  ngOnInit(): void {
    this.cargarInicial();
  }

  private cargarInicial(): void {
    this.cargando.set(true);
    this.error.set('');

    forkJoin({
      usuarios: this.servicio.listar(),
      roles: this.servicio.listarRoles(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.usuarios.set(respuesta.usuarios.data ?? []);
          this.roles.set(respuesta.roles.data ?? []);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(err.error?.message ?? 'No se pudieron cargar los usuarios y roles.');
          this.cargando.set(false);
        },
      });
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.servicio.listar(this.busqueda())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.usuarios.set(respuesta.data ?? []);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(err.error?.message ?? 'No se pudieron cargar los usuarios.');
          this.cargando.set(false);
        },
      });
  }

  protected onBusquedaChange(valor: string): void {
    this.busqueda.set(valor);
  }

  protected readonly mostrarPassword = signal(false);

  protected abrirCrear(): void {
    this.form = this.formularioVacio();
    this.editandoId = null;
    this.errorModal.set('');
    this.mostrarPassword.set(false);
    this.modal.set('crear');
  }

  protected abrirEditar(usuario: UsuarioSistema): void {
    const rol = this.roles().find((item) => item.nombre === usuario.rol);
    this.editandoId = usuario.id;
    this.form = {
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      email: usuario.email,
      password: '',
      rol_id: rol?.id ?? null,
    };
    this.errorModal.set('');
    this.modal.set('editar');
  }

  protected cerrarModal(): void {
    if (this.guardando()) return;
    this.modal.set(null);
    this.errorModal.set('');
  }

  protected guardar(): void {
    if (this.guardando()) return;

    const nombre = this.form.nombre.trim();
    const apellido = this.form.apellido.trim();
    const email = this.form.email.trim().toLowerCase();
    const rolId = Number(this.form.rol_id);

    if (!nombre || !apellido || !email || !rolId) {
      this.errorModal.set('Completa el nombre, apellido, correo y rol.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.errorModal.set('Ingresa un correo electrónico válido.');
      return;
    }

    if (!this.roles().some((rol) => rol.id === rolId)) {
      this.errorModal.set('Selecciona un rol válido.');
      return;
    }

    const payload: UsuarioPayload = {
      nombre,
      apellido,
      email,
      rol_id: rolId,
    };

    if (this.editandoId === null) {
      const password = this.form.password;
      if (password.length < 8) {
        this.errorModal.set('La contraseña inicial debe tener al menos 8 caracteres.');
        return;
      }

      const crearPayload: CrearUsuarioPayload = { ...payload, password };
      this.guardando.set(true);
      this.servicio.crear(crearPayload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (respuesta) => {
            this.guardando.set(false);
            this.modal.set(null);
            this.aviso.set(respuesta.message ?? 'Usuario registrado correctamente.');
            this.cargar();
          },
          error: (err) => {
            this.errorModal.set(err.error?.message ?? 'No se pudo registrar el usuario.');
            this.guardando.set(false);
          },
        });
      return;
    }

    this.guardando.set(true);
    this.servicio.editar(this.editandoId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.guardando.set(false);
          this.modal.set(null);
          this.aviso.set(respuesta.message ?? 'Usuario actualizado correctamente.');
          this.cargar();
        },
        error: (err) => {
          this.errorModal.set(err.error?.message ?? 'No se pudo actualizar el usuario.');
          this.guardando.set(false);
        },
      });
  }

  protected cambiarEstado(usuario: UsuarioSistema): void {
    const usuarioActualId = this.auth.usuario()?.id;
    if (usuario.id === usuarioActualId || this.cambiandoId() !== null) return;

    const nuevoEstado = !usuario.activo;
    const accion = nuevoEstado ? 'activar' : 'desactivar';
    const confirmado = window.confirm(`¿Deseas ${accion} la cuenta de ${usuario.nombre} ${usuario.apellido}?`);
    if (!confirmado) return;

    this.cambiandoId.set(usuario.id);
    this.servicio.cambiarEstado(usuario.id, nuevoEstado)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.cambiandoId.set(null);
          this.aviso.set(respuesta.message ?? `Usuario ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`);
          this.cargar();
        },
        error: (err) => {
          this.cambiandoId.set(null);
          this.error.set(err.error?.message ?? 'No se pudo cambiar el estado del usuario.');
        },
      });
  }

  protected esCuentaPropiaEnEdicion(): boolean {
    return this.editandoId !== null && this.editandoId === this.auth.usuario()?.id;
  }

  protected nombreRol(rol: Rol | string): string {
    const nombres: Record<string, string> = {
      admin: 'Administrador',
      ventas: 'Ventas',
      almacen: 'Almacén',
      tecnico: 'Técnico',
    };
    return nombres[rol] ?? rol;
  }

  protected fecha(valor?: string): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return '—';
    return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(fecha);
  }

  private formularioVacio(): FormUsuario {
    return {
      nombre: '',
      apellido: '',
      email: '',
      password: '',
      rol_id: null,
    };
  }
}
