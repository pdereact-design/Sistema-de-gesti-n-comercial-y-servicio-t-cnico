import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { telefonoWhatsAppValido } from '../../../core/utils/catalogo-publico.utils';
import { IMAGENES_SECCIONES } from '../../../core/utils/catalogo-imagenes';
import { CatalogoMarco } from '../catalogo-marco/catalogo-marco';

@Component({
  selector: 'app-catalogo-servicio',
  standalone: true,
  imports: [CatalogoMarco, RouterLink],
  templateUrl: './catalogo-servicio.html',
  styleUrls: ['../catalogo-paginas.scss', './catalogo-servicio.scss'],
})
export class CatalogoServicio {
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
}
