import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { EncuestasService, mensajeError } from '../../../core/services/encuestas.service';
import {
  DashboardEstudiante,
  DimensionAgrupacion,
  EstudianteGrupoAnalitica,
  GrupoAnalitica,
  ReporteAnaliticaGrupos,
} from '../../../shared/models/dashboard-estudiante.model';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';

interface OpcionAgrupacion {
  value: DimensionAgrupacion;
  label: string;
  singular: string;
  icon: string;
}

const OPCIONES_AGRUPACION: readonly OpcionAgrupacion[] = [
  { value: 'academicGroup', label: 'Por grupo', singular: 'grupo', icon: 'bi-people' },
  { value: 'classroom', label: 'Por salón', singular: 'salón', icon: 'bi-door-open' },
  { value: 'career', label: 'Por carrera', singular: 'carrera', icon: 'bi-mortarboard' },
  { value: 'semester', label: 'Por semestre', singular: 'semestre', icon: 'bi-layers' },
];

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [RouterLink, UeLoaderComponent],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.scss',
})
export class StudentDashboard implements OnInit, OnDestroy {
  private readonly encuestasService = inject(EncuestasService);
  private analyticsRequest?: Subscription;
  private studentRequest?: Subscription;

  protected readonly opcionesAgrupacion = OPCIONES_AGRUPACION;

  // Dimensión activa y filtros combinables
  protected readonly groupBy = signal<DimensionAgrupacion>('academicGroup');
  protected readonly filtroEncuesta = signal('');
  protected readonly filtroGrupo = signal('');
  protected readonly filtroSalon = signal('');
  protected readonly filtroCarrera = signal('');
  protected readonly filtroSemestre = signal('');

  // Datos cargados
  protected readonly reporte = signal<ReporteAnaliticaGrupos | null>(null);
  protected readonly grupoSeleccionadoKey = signal<string | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorMensaje = signal<string | null>(null);

  // Drill-down opcional a un estudiante del grupo
  protected readonly estudianteDetalle = signal<EstudianteGrupoAnalitica | null>(null);
  protected readonly dashboardEstudiante = signal<DashboardEstudiante | null>(null);
  protected readonly cargandoEstudiante = signal(false);

  protected readonly dimensionActual = computed(
    () => OPCIONES_AGRUPACION.find((o) => o.value === this.groupBy()) ?? OPCIONES_AGRUPACION[0],
  );

  protected readonly hayFiltrosActivos = computed(
    () =>
      Boolean(
        this.filtroEncuesta() ||
          this.filtroGrupo() ||
          this.filtroSalon() ||
          this.filtroCarrera() ||
          this.filtroSemestre(),
      ),
  );

  protected readonly grupoSeleccionado = computed<GrupoAnalitica | null>(() => {
    const grupos = this.reporte()?.groups ?? [];
    if (grupos.length === 0) return null;
    const key = this.grupoSeleccionadoKey();
    return grupos.find((g) => g.key === key) ?? grupos[0];
  });

  ngOnInit(): void {
    this.cargarAnalitica();
  }

  ngOnDestroy(): void {
    this.analyticsRequest?.unsubscribe();
    this.studentRequest?.unsubscribe();
  }

  protected cambiarAgrupacion(dimension: DimensionAgrupacion): void {
    if (this.groupBy() === dimension) return;
    this.groupBy.set(dimension);
    this.grupoSeleccionadoKey.set(null);
    this.cerrarDetalleEstudiante();
    this.cargarAnalitica();
  }

  protected actualizarFiltro(
    campo: 'encuesta' | 'grupo' | 'salon' | 'carrera' | 'semestre',
    event: Event,
  ): void {
    const valor = (event.target as HTMLSelectElement).value;
    if (campo === 'encuesta') this.filtroEncuesta.set(valor);
    else if (campo === 'grupo') this.filtroGrupo.set(valor);
    else if (campo === 'salon') this.filtroSalon.set(valor);
    else if (campo === 'carrera') this.filtroCarrera.set(valor);
    else this.filtroSemestre.set(valor);

    this.grupoSeleccionadoKey.set(null);
    this.cerrarDetalleEstudiante();
    this.cargarAnalitica();
  }

  protected limpiarFiltros(): void {
    this.filtroEncuesta.set('');
    this.filtroGrupo.set('');
    this.filtroSalon.set('');
    this.filtroCarrera.set('');
    this.filtroSemestre.set('');
    this.grupoSeleccionadoKey.set(null);
    this.cerrarDetalleEstudiante();
    this.cargarAnalitica();
  }

  protected seleccionarGrupo(grupo: GrupoAnalitica): void {
    this.grupoSeleccionadoKey.set(grupo.key);
    this.cerrarDetalleEstudiante();
  }

  protected verDetalleEstudiante(estudiante: EstudianteGrupoAnalitica): void {
    if (this.estudianteDetalle()?.id === estudiante.id) {
      this.cerrarDetalleEstudiante();
      return;
    }

    this.studentRequest?.unsubscribe();
    this.estudianteDetalle.set(estudiante);
    this.dashboardEstudiante.set(null);
    this.cargandoEstudiante.set(true);

    this.studentRequest = this.encuestasService.obtenerDashboardEstudiante(estudiante.id).subscribe({
      next: (datos) => {
        this.dashboardEstudiante.set(datos);
        this.cargandoEstudiante.set(false);
      },
      error: (err) => {
        this.errorMensaje.set(mensajeError(err, 'No pudimos cargar las respuestas de este estudiante.'));
        this.cargandoEstudiante.set(false);
      },
    });
  }

  protected cerrarDetalleEstudiante(): void {
    this.studentRequest?.unsubscribe();
    this.estudianteDetalle.set(null);
    this.dashboardEstudiante.set(null);
    this.cargandoEstudiante.set(false);
  }

  private cargarAnalitica(): void {
    this.analyticsRequest?.unsubscribe();
    this.cargando.set(true);
    this.errorMensaje.set(null);

    this.analyticsRequest = this.encuestasService
      .obtenerAnaliticaGrupos({
        groupBy: this.groupBy(),
        surveyId: this.filtroEncuesta() || undefined,
        academicGroup: this.filtroGrupo() || undefined,
        classroom: this.filtroSalon() || undefined,
        career: this.filtroCarrera() || undefined,
        semester: this.filtroSemestre() || undefined,
      })
      .subscribe({
        next: (datos) => {
          this.reporte.set(datos);
          if (datos.groups.length > 0 && !datos.groups.some((g) => g.key === this.grupoSeleccionadoKey())) {
            this.grupoSeleccionadoKey.set(datos.groups[0].key);
          }
          this.cargando.set(false);
        },
        error: (err) => {
          this.errorMensaje.set(mensajeError(err, 'No pudimos cargar las estadísticas por grupo y filtro.'));
          this.cargando.set(false);
        },
      });
  }

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
