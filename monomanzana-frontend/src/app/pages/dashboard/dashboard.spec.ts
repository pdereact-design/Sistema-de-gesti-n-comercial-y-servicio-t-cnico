import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { Dashboard } from './dashboard';
import { AuthService } from '../../core/services/auth.service';
import { CajaService } from '../../core/services/caja.service';
import { InventarioService } from '../../core/services/inventario.service';
import { ProductosService } from '../../core/services/productos.service';
import { ServicioService } from '../../core/services/servicio.service';
import { VentasService } from '../../core/services/ventas.service';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    const usuario = signal({
      id: 1,
      nombre: 'Usuario de prueba',
      apellido: 'Admin',
      email: 'admin@monomanzana.local',
      rol: 'admin' as const,
    });

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            usuario: () => usuario(),
            rol: () => usuario()?.rol ?? null,
            tieneRol: (...roles: string[]) => roles.includes(usuario()?.rol ?? ''),
            cargarPerfil: () => of({ success: true, data: usuario() }),
          },
        },
        {
          provide: ProductosService,
          useValue: {
            getProductos: () => of({ success: true, total: 0, data: [] }),
          },
        },
        {
          provide: InventarioService,
          useValue: {
            listarAlertas: () => of({ success: true, total: 0, data: [] }),
          },
        },
        {
          provide: VentasService,
          useValue: {
            listar: () => of({ success: true, total: 0, data: [] }),
          },
        },
        {
          provide: ServicioService,
          useValue: {
            listar: () => of({ success: true, total: 0, data: [] }),
          },
        },
        {
          provide: CajaService,
          useValue: {
            obtenerSesionActiva: () => of({ success: false, message: 'Sin sesión abierta.' }),
            listarMovimientos: () => of({ success: true, total: 0, data: [] }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should not show hard-coded demonstration values', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('$2,480');
    expect(text).not.toContain('Carlos Mendoza');
    expect(text).not.toContain('REP-PANT-IP12');
  });
});
