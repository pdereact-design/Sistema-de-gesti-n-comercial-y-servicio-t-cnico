import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError, of } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { ProductosService } from '../../core/services/productos.service';
import { Productos } from './productos';

describe('Productos', () => {
  let fixture: ComponentFixture<Productos>;
  let respuestasBusqueda = 0;

  beforeEach(async () => {
    respuestasBusqueda = 0;
    const productosService = {
      getCategorias: () => of({ success: true, data: [] }),
      getModelos: () => of({ success: true, data: [] }),
      getProductos: () => {
        respuestasBusqueda++;
        if (respuestasBusqueda === 2) {
          return throwError(() => ({ error: { message: 'Fallo temporal' } }));
        }
        return of({ success: true, data: [{ id: respuestasBusqueda, nombre: 'Producto recuperado' }] });
      },
    };

    await TestBed.configureTestingModule({
      imports: [Productos],
      providers: [
        provideRouter([]),
        { provide: ProductosService, useValue: productosService },
        { provide: AuthService, useValue: { tieneRol: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Productos);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('continúa buscando después de un error y limpia el mensaje al recuperarse', async () => {
    const componente = fixture.componentInstance as any;

    componente.onBusquedaChange('consulta fallida');
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(componente.error()).toBe('Fallo temporal');

    componente.onBusquedaChange('consulta posterior');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(respuestasBusqueda).toBe(3);
    expect(componente.error()).toBe('');
    expect(componente.productos()[0].nombre).toBe('Producto recuperado');
  });
});
