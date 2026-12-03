import { Component, input, signal } from '@angular/core';
import type { TipoCatalogo } from '../../../core/models/catalogo.models';

@Component({
  selector: 'app-catalogo-imagen',
  standalone: true,
  templateUrl: './catalogo-imagen.html',
  styleUrl: './catalogo-imagen.scss',
})
export class CatalogoImagen {
  readonly src = input<string | null>(null);
  readonly nombre = input('Producto MonoManzana');
  readonly tipo = input<TipoCatalogo>('iphone');
  readonly grande = input(false);
  readonly vistaSecundaria = input(false);
  protected readonly imagenConError = signal<string | null>(null);
}
