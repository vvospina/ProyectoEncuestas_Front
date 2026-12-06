import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import Swal from 'sweetalert2';
import { Encuesta } from '../../../shared/models/encuesta.models';
import { OpcionPregunta, Pregunta } from '../../../shared/models/pregunta.model';
import { DetalleRespuesta, EncuestasService, mensajeError } from '../../../core/services/encuestas.service';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';
import { obtenerLetraOpcion } from '../../admin/surveys/create/survey-form.validators';

const ETIQUETAS_ESCALA = ['Muy en desacuerdo', 'En desacuerdo', 'Neutral', 'De acuerdo', 'Muy de acuerdo'];

@Component({
  selector: 'app-surveys',
  standalone: true,
  imports: [UeLoaderComponent],
  templateUrl: './surveys.html',
  styleUrls: ['./surveys.scss']
})
export class SurveysComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly encuestasService = inject(EncuestasService);

  encuesta = signal<Encuesta | null>(null);
  enviando = signal(false);
  indicePreguntaActual = signal(0);

  /** Opciones elegidas por pregunta (escala y selección múltiple). */
  private readonly opcionesElegidas = signal<Record<string, number[]>>({});
  /** Texto escrito por pregunta (respuesta abierta). */
  private readonly textos = signal<Record<string, string>>({});
    /** Estrella sobre la que está el mouse (para la vista previa al pasar el cursor). */
  private readonly estrellaHover = signal<{ preguntaId: string; valor: number } | null>(null);

  preguntas = computed<Pregunta[]>(() => (this.encuesta()?.preguntas ?? []).filter((p) => p.estado === 'ACTIVA'));
  preguntaActual = computed<Pregunta | null>(() => this.preguntas()[this.indicePreguntaActual()] ?? null);
  numeroPreguntaVisual = computed(() => this.indicePreguntaActual() + 1);
  progresoPorcentaje = computed(() => (this.numeroPreguntaVisual() / (this.preguntas().length || 1)) * 100);
  esUltimaPregunta = computed(() => this.indicePreguntaActual() === this.preguntas().length - 1);
  esPrimeraPregunta = computed(() => this.indicePreguntaActual() === 0);

  /** Una pregunta opcional se puede dejar en blanco. */
  puedeAvanzar = computed(() => {
    const pregunta = this.preguntaActual();
    return !!pregunta && (!pregunta.requerida || this.tieneRespuesta(pregunta));
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';

    this.encuestasService.obtenerEncuestaPorId(id).subscribe({
      next: (encuesta) => {
        if (encuesta.respondida) {
          Swal.fire('Encuesta ya respondida', 'Cada encuesta se puede responder una sola vez.', 'info');
          this.router.navigate(['/user/available-surveys']);
          return;
        }
        if (encuesta.fechaCierre && new Date(encuesta.fechaCierre).getTime() < Date.now()) {
          Swal.fire('Encuesta cerrada', 'El período para responder esta encuesta ya expiró.', 'info');
          this.router.navigate(['/user/available-surveys']);
          return;
        }
        this.encuesta.set(encuesta);
      },
      error: (err) => {
        Swal.fire('Encuesta no disponible', mensajeError(err, 'No pudimos cargar la encuesta.'), 'error');
        this.router.navigate(['/user/available-surveys']);
      },
    });
  }

  estaElegida(preguntaId: string, opcionId: number): boolean {
    return (this.opcionesElegidas()[preguntaId] ?? []).includes(opcionId);
  }

  textoDe(preguntaId: string): string {
    return this.textos()[preguntaId] ?? '';
  }

    /** Valor (1 a 5) de la opción que el usuario eligió; 0 si no ha elegido ninguna. */
  private valorElegidoEscala(pregunta: Pregunta): number {
    const opcionId = (this.opcionesElegidas()[pregunta.id] ?? [])[0];
    const opcion = pregunta.opciones?.find((o) => o.id === opcionId);
    return opcion ? Number(opcion.texto) : 0;
  }

  /** Una estrella se pinta si su valor es menor o igual al elegido (o al que está en hover). */
  estrellaLlena(pregunta: Pregunta, opcion: OpcionPregunta): boolean {
    const hover = this.estrellaHover();
    const referencia = hover?.preguntaId === pregunta.id ? hover.valor : this.valorElegidoEscala(pregunta);
    return Number(opcion.texto) <= referencia;
  }

  previsualizarEstrella(pregunta: Pregunta, opcion: OpcionPregunta): void {
    this.estrellaHover.set({ preguntaId: pregunta.id, valor: Number(opcion.texto) });
  }

  quitarPrevisualizacion(): void {
    this.estrellaHover.set(null);
  }

  /** Letra A, B, C... para las opciones de selección múltiple. */
  letraOpcion(indice: number): string {
    return obtenerLetraOpcion(indice);
  }

  /** Texto descriptivo del valor de escala elegido (1 a 5). */
  etiquetaEscala(pregunta: Pregunta): string {
    const valor = this.valorElegidoEscala(pregunta);
    return valor > 0 ? `Seleccionado: ${valor} — ${ETIQUETAS_ESCALA[valor - 1] ?? ''}` : 'Toca una estrella para calificar del 1 al 5';
  }

  /** Indica si la pregunta del panel lateral ya tiene respuesta. */
  estaRespondida(pregunta: Pregunta): boolean {
    return this.tieneRespuesta(pregunta);
  }

  /** Porcentaje de preguntas respondidas (barra del panel lateral). */
  porcentajeCompletado = computed(() => {
    const total = this.preguntas().length;
    if (total === 0) return 0;
    const respondidas = this.preguntas().filter((p) => this.tieneRespuesta(p)).length;
    return Math.round((respondidas * 100) / total);
  });

  /** Salta a una pregunta desde el mapa de pasos del panel lateral. */
  irAPregunta(indice: number): void {
    if (this.enviando() || indice < 0 || indice >= this.preguntas().length) return;
    this.indicePreguntaActual.set(indice);
  }

  /** En escala solo se elige una opción; en selección múltiple se pueden marcar varias. */
  elegirOpcion(pregunta: Pregunta, opcionId: number): void {
    this.opcionesElegidas.update((actuales) => {
      const elegidas = actuales[pregunta.id] ?? [];
      let nuevas = [opcionId];
      if (pregunta.tipo === 'SELECCION_MULTIPLE') {
        nuevas = elegidas.includes(opcionId) ? elegidas.filter((id) => id !== opcionId) : [...elegidas, opcionId];
      }
      return { ...actuales, [pregunta.id]: nuevas };
    });
  }

  escribirTexto(preguntaId: string, event: Event): void {
    const valor = (event.target as HTMLTextAreaElement).value;
    this.textos.update((actuales) => ({ ...actuales, [preguntaId]: valor }));
  }

  siguienteOFinalizar(): void {
    if (this.enviando()) return;
    if (this.esUltimaPregunta()) {
      this.finalizar();
    } else {
      this.indicePreguntaActual.update((indice) => indice + 1);
    }
  }

  anterior(): void {
    if (!this.esPrimeraPregunta()) {
      this.indicePreguntaActual.update((indice) => indice - 1);
    }
  }

  private tieneRespuesta(pregunta: Pregunta): boolean {
    if (pregunta.tipo === 'ABIERTA') {
      return this.textoDe(pregunta.id).trim() !== '';
    }
    return (this.opcionesElegidas()[pregunta.id] ?? []).length > 0;
  }

  private construirDetalles(): DetalleRespuesta[] {
    return this.preguntas().flatMap((pregunta): DetalleRespuesta[] => {
      if (pregunta.tipo === 'ABIERTA') {
        const texto = this.textoDe(pregunta.id).trim();
        return texto ? [{ preguntaId: pregunta.id, texto }] : [];
      }
      return (this.opcionesElegidas()[pregunta.id] ?? []).map((opcionId) => ({ preguntaId: pregunta.id, opcionId }));
    });
  }

  private finalizar(): void {
    const encuesta = this.encuesta();
    if (!encuesta || this.enviando()) return;

    const faltante = this.preguntas().findIndex((p) => p.requerida && !this.tieneRespuesta(p));
    if (faltante >= 0) {
      this.indicePreguntaActual.set(faltante);
      Swal.fire('Falta una respuesta obligatoria', `Responde la pregunta ${faltante + 1} para poder enviar la encuesta.`, 'warning');
      return;
    }

    const detalles = this.construirDetalles();
    if (detalles.length === 0) {
      Swal.fire('Responde al menos una pregunta', 'Debes contestar al menos una pregunta antes de enviar la encuesta.', 'warning');
      return;
    }

    const respondidas = this.preguntas().filter((pregunta) => this.tieneRespuesta(pregunta)).length;
    this.enviando.set(true);

    this.encuestasService.enviarRespuestas(encuesta.id, detalles).subscribe({
      next: () => {
        this.router.navigate(['/user/responder-encuesta', encuesta.id, 'completada'], {
          state: { titulo: encuesta.titulo, total: this.preguntas().length, respondidas },
        });
      },
      error: (err) => {
        this.enviando.set(false);
        Swal.fire('No se pudo enviar', mensajeError(err, 'Hubo un problema al enviar la encuesta.'), 'error');
        if (err?.status === 409) {
          this.router.navigate(['/user/available-surveys']);
        }
      },
    });
  }
}
