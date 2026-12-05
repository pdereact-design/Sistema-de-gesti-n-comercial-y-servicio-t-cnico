import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { telefonoWhatsAppValido } from '../../../core/utils/catalogo-publico.utils';
import { IMAGENES_SECCIONES } from '../../../core/utils/catalogo-imagenes';
import { CatalogoMarco } from '../catalogo-marco/catalogo-marco';
import { CatalogoService } from '../../../core/services/catalogo.service';
import type { EstadoServicioPublico } from '../../../core/models/catalogo.models';

@Component({
  selector: 'app-catalogo-servicio',
  standalone: true,
  imports: [CatalogoMarco, RouterLink, FormsModule, CommonModule],
  templateUrl: './catalogo-servicio.html',
  styleUrls: ['../catalogo-paginas.scss', './catalogo-servicio.scss'],
})
export class CatalogoServicio {
  private readonly catalogo = inject(CatalogoService);
  protected readonly imagenTaller = IMAGENES_SECCIONES.servicio;
  protected readonly tiposConsulta = [
    { titulo: 'Pantalla y táctil', descripcion: 'Consulta por golpes, fallas de imagen o problemas con la respuesta táctil.' },
    { titulo: 'Batería y autonomía', descripcion: 'Cuéntanos si la batería dura poco, se descarga de golpe o presenta dificultades de carga.' },
    { titulo: 'Puerto de carga', descripcion: 'Solicita una evaluación cuando el equipo tiene problemas al conectar el cargador.' },
    { titulo: 'Cámaras y audio', descripcion: 'Consulta por problemas con las cámaras, los altavoces o el micrófono.' },
    { titulo: 'Funcionamiento y software', descripcion: 'Explícanos los reinicios, bloqueos o dificultades de funcionamiento.' },
    { titulo: 'Diagnóstico general', descripcion: 'Describe el problema para coordinar la revisión y conocer las alternativas de atención.' },
  ];
  protected readonly pasos = [
    { numero: '01', titulo: 'Cuéntanos qué ocurre', descripcion: 'Escríbenos el modelo de tu equipo y la falla que presenta.' },
    { numero: '02', titulo: 'Coordina la evaluación', descripcion: 'Nuestro equipo confirma cómo y cuándo puede revisar el dispositivo.' },
    { numero: '03', titulo: 'Recibe información', descripcion: 'Tras la evaluación, se informan el diagnóstico y las opciones de servicio disponibles.' },
  ];
  protected readonly contactoWhatsApp = (() => {
    const numero = telefonoWhatsAppValido(environment.whatsappNumber);
    if (!numero) return null;
    const mensaje = 'Hola, quiero consultar por el servicio técnico de MonoManzana. Mi equipo es: ____. El problema que presenta es: ____.';
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
  })();

  protected consultaNumeroInput = '';
  protected consultaImeiInput = '';
  protected consultaSerieInput = '';
  protected consultaClienteInput = '';
  protected readonly resultadosConsulta = signal<EstadoServicioPublico[]>([]);
  protected readonly cargandoConsulta = signal(false);
  protected readonly errorConsulta = signal('');
  protected readonly consultaRealizada = signal(false);

  protected consultarEstado(): void {
    const numero = this.consultaNumeroInput.trim();
    const imei = this.consultaImeiInput.trim();
    const serie = this.consultaSerieInput.trim();
    const cliente = this.consultaClienteInput.trim();

    if (!numero && !imei && !serie && !cliente) {
      this.errorConsulta.set('Ingresa al menos un dato: número de orden, IMEI, número de serie o nombre del cliente.');
      this.consultaRealizada.set(false);
      return;
    }

    this.cargandoConsulta.set(true);
    this.errorConsulta.set('');
    this.consultaRealizada.set(false);

    this.catalogo.getEstadoServicio({ numero_orden: numero || undefined, imei: imei || undefined, serie: serie || undefined, cliente: cliente || undefined })
      .subscribe({
        next: (respuesta) => {
          this.resultadosConsulta.set(respuesta.data ?? []);
          this.consultaRealizada.set(true);
          this.cargandoConsulta.set(false);
        },
        error: (error) => {
          this.errorConsulta.set(error.error?.message ?? 'No se pudo consultar el estado. Inténtalo nuevamente.');
          this.cargandoConsulta.set(false);
        },
      });
  }

  protected etiquetaEstadoPublico(estado: string): string {
    const etiquetas: Record<string, string> = {
      recibido: 'Recibido',
      diagnostico: 'En diagnóstico',
      presupuesto: 'Presupuesto en evaluación',
      aprobado: 'Presupuesto aprobado',
      en_reparacion: 'En reparación',
      esperando_repuesto: 'Esperando repuesto',
      revision_final: 'Revisión final',
      listo: 'Listo para entrega',
      entregado: 'Entregado',
      cancelado: 'Cancelado',
    };
    return etiquetas[estado] ?? estado;
  }
}
