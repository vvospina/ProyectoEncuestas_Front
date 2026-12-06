import { Component, computed, signal, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EncuestasService, mensajeError } from '../../../core/services/encuestas.service';
import { EstadoEncuestaAdmin, ESTADOS_ENCUESTA_ADMIN } from '../../../shared/models/estado-encuesta-admin.model';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';

interface Survey {
  id: string;
  name: string;
  description: string;
  questions: number;
  responses: number;
  status: EstadoEncuestaAdmin;
  /** Formato ISO 'YYYY-MM-DD' para poder comparar fechas fácilmente. */
  createdAt: string;
}

@Component({
  selector: 'app-surveys',
  imports: [RouterLink, UeLoaderComponent],
  templateUrl: './surveys.html',
  styleUrl: './surveys.scss',
})
export class Surveys implements OnInit {
  protected readonly estados = ESTADOS_ENCUESTA_ADMIN;
  private readonly encuestasService = inject(EncuestasService);

  protected readonly errorMensaje = signal<string | null>(null);
  protected readonly cargando = signal(true);

  protected readonly selectedStatus = signal('TODOS');
  protected readonly fechaDesde = signal('');
  protected readonly fechaHasta = signal('');

  protected readonly surveys = signal<Survey[]>([]);

  protected readonly filteredSurveys = computed(() => {
    const status = this.selectedStatus();
    const desde = this.fechaDesde();
    const hasta = this.fechaHasta();

    return this.surveys().filter((survey) => {
      const matchesStatus = status === 'TODOS' || survey.status === status;
      const matchesDesde = !desde || survey.createdAt >= desde;
      const matchesHasta = !hasta || survey.createdAt <= hasta;

      return matchesStatus && matchesDesde && matchesHasta;
    });
  });

  ngOnInit(): void {
    this.cargarEncuestas();
  }

  private cargarEncuestas(): void {
    this.cargando.set(true);
    this.encuestasService.listarEncuestas().subscribe({
      next: (encuestas) => {
        this.surveys.set(
          encuestas.map((encuesta) => ({
            id: encuesta.id,
            name: encuesta.titulo,
            description: encuesta.descripcion ?? '',
            questions: encuesta.totalPreguntas ?? 0,
            responses: encuesta.totalRespuestas ?? 0,
            status: encuesta.estado ?? 'BORRADOR',
            createdAt: encuesta.fechaCreacion ?? '',
          })),
        );
        this.cargando.set(false);
      },
      error: (err) => {
        this.errorMensaje.set(mensajeError(err, 'No pudimos cargar las encuestas.'));
        this.cargando.set(false);
      },
    });
  }

  protected updateStatus(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedStatus.set(select.value);
  }

  protected updateFechaDesde(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fechaDesde.set(input.value);
  }

  protected updateFechaHasta(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fechaHasta.set(input.value);
  }

  protected limpiarFechas(): void {
    this.fechaDesde.set('');
    this.fechaHasta.set('');
  }

  /** Convierte 'YYYY-MM-DD' a un texto legible: '05 dic 2026'. */
  protected formatDate(iso: string): string {
    if (!iso) return 'Sin fecha';
    const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) return 'Sin fecha';
    const fecha = new Date(year, month - 1, day);
    return fecha.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
