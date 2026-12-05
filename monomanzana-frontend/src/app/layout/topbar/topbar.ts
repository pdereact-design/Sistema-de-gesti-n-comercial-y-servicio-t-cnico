
import { Component, OnInit, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { InventarioService } from '../../core/services/inventario.service';
import type { AlertaInventario } from '../../core/models/inventario.models';

@Component({
  selector: 'app-topbar',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
})
export class Topbar implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly inventario = inject(InventarioService);

  protected readonly busqueda = signal('');
  protected readonly notificacionesAbiertas = signal(false);
  protected readonly alertas = signal<AlertaInventario[]>([]);
  protected readonly cargandoAlertas = signal(false);
  protected readonly errorAlertas = signal(false);
  private alertasCargadas = false;

  protected readonly fechaHoy = signal(
    new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  );

  protected readonly cambioPasswordAbierto = signal(false);
  protected readonly guardandoPassword = signal(false);
  protected readonly errorPassword = signal('');
  protected readonly avisoPassword = signal('');

  protected passwordActual = '';
  protected passwordNuevo = '';
  protected confirmarPassword = '';

  // Mostrar u ocultar contraseñas
  protected mostrarPasswordActual = false;
  protected mostrarPasswordNuevo = false;
  protected mostrarConfirmarPassword = false;

  // Datos del usuario autenticado
  protected readonly nombreUsuario = computed(
    () => this.auth.usuario()?.nombre ?? 'Usuario'
  );

  protected readonly rolUsuario = computed(
    () => this.auth.usuario()?.rol ?? ''
  );

  ngOnInit(): void {
    this.cargarAlertas();
  }

  protected toggleNotificaciones(): void {
    const abrir = !this.notificacionesAbiertas();
    this.notificacionesAbiertas.set(abrir);
    if (abrir && !this.alertasCargadas) this.cargarAlertas();
  }

  protected cerrarNotificaciones(): void {
    this.notificacionesAbiertas.set(false);
  }

  private cargarAlertas(): void {
    if (this.cargandoAlertas()) return;
    this.cargandoAlertas.set(true);
    this.errorAlertas.set(false);

    this.inventario.listarAlertas().subscribe({
      next: (respuesta) => {
        this.alertas.set(Array.isArray(respuesta.data) ? respuesta.data : []);
        this.alertasCargadas = true;
        this.cargandoAlertas.set(false);
      },
      error: () => {
        this.errorAlertas.set(true);
        this.cargandoAlertas.set(false);
      },
    });
  }

  protected readonly totalAlertas = computed(() => this.alertas().length);

  protected alertaTexto(alerta: AlertaInventario): string {
    return `${alerta.producto} · stock ${alerta.stock_actual} / mínimo ${alerta.stock_minimo}`;
  }

  protected abrirCambioPassword(): void {
    this.passwordActual = '';
    this.passwordNuevo = '';
    this.confirmarPassword = '';

    this.mostrarPasswordActual = false;
    this.mostrarPasswordNuevo = false;
    this.mostrarConfirmarPassword = false;

    this.errorPassword.set('');
    this.avisoPassword.set('');
    this.cambioPasswordAbierto.set(true);
  }

  protected cerrarCambioPassword(): void {
    if (this.guardandoPassword()) return;

    this.cambioPasswordAbierto.set(false);
    this.errorPassword.set('');
  }

  protected guardarCambioPassword(): void {
    this.errorPassword.set('');

    if (
      !this.passwordActual ||
      !this.passwordNuevo ||
      !this.confirmarPassword
    ) {
      this.errorPassword.set('Completa todos los campos.');
      return;
    }

    if (this.passwordNuevo.length < 8) {
      this.errorPassword.set(
        'La nueva contraseña debe tener al menos 8 caracteres.'
      );
      return;
    }

    if (this.passwordNuevo !== this.confirmarPassword) {
      this.errorPassword.set(
        'La confirmación no coincide con la nueva contraseña.'
      );
      return;
    }

    if (this.passwordActual === this.passwordNuevo) {
      this.errorPassword.set(
        'La nueva contraseña debe ser diferente a la actual.'
      );
      return;
    }

    this.guardandoPassword.set(true);

    this.auth.cambiarPassword({
      password_actual: this.passwordActual,
      password_nuevo: this.passwordNuevo,
    }).subscribe({
      next: (respuesta) => {
        this.guardandoPassword.set(false);
        this.cambioPasswordAbierto.set(false);

        this.passwordActual = '';
        this.passwordNuevo = '';
        this.confirmarPassword = '';

        this.avisoPassword.set(
          respuesta.message ?? 'Contraseña actualizada correctamente.'
        );
      },
      error: (err: Error) => {
        this.guardandoPassword.set(false);

        this.errorPassword.set(
          err.message ?? 'No se pudo actualizar la contraseña.'
        );
      },
    });
  }

  protected cerrarAvisoPassword(): void {
    this.avisoPassword.set('');
  }

  protected logout(): void {
    this.auth.logout();
  }
}
