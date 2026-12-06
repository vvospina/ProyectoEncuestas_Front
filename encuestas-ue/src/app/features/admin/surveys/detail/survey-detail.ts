import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import Swal from 'sweetalert2';
import { EncuestasService, mensajeError } from '../../../../core/services/encuestas.service';
import { QrService } from '../../../../core/services/qr.service';
import { Encuesta } from '../../../../shared/models/encuesta.models';
import { TIPOS_PREGUNTA, TipoPregunta } from '../../../../shared/models/pregunta.model';
import { UeLoaderComponent } from '../../../../shared/ui/ue-loader/ue-loader';
import { obtenerLetraOpcion } from '../create/survey-form.validators';

/** Detalle y gestión de una encuesta (ver preguntas, editar, resultados, QR y cambio de estado). */
@Component({
  selector: 'app-survey-detail',
  imports: [RouterLink, UeLoaderComponent],
  templateUrl: './survey-detail.html',
  styleUrl: './survey-detail.scss',
})
export class SurveyDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly encuestasService = inject(EncuestasService);
  private readonly qrService = inject(QrService);

  protected readonly encuesta = signal<Encuesta | null>(null);
  protected readonly procesando = signal(false);
  protected readonly errorMensaje = signal<string | null>(null);

  protected readonly qrAbierto = signal(false);
  protected readonly qrDataUrl = signal<string | null>(null);
  protected readonly qrLoading = signal(false);

  private surveyId = '';

  ngOnInit(): void {
    this.surveyId = this.route.snapshot.paramMap.get('id') ?? '';
    this.cargarEncuesta();
  }

  private cargarEncuesta(): void {
    this.encuestasService.obtenerEncuestaPorId(this.surveyId).subscribe({
      next: (encuesta) => {
        this.encuesta.set(encuesta);
        this.procesando.set(false);
      },
      error: (err) => {
        this.procesando.set(false);
        Swal.fire('Encuesta no disponible', mensajeError(err, 'No pudimos cargar la encuesta.'), 'error');
        this.router.navigate(['/admin/surveys']);
      },
    });
  }

  private aplicarCambio(cambio: Observable<unknown>, tituloExito: string): void {
    this.errorMensaje.set(null);
    this.procesando.set(true);
    cambio.subscribe({
      next: () => {
        this.cargarEncuesta();
        void Swal.fire({
          icon: 'success',
          title: tituloExito,
          timer: 1300,
          showConfirmButton: false,
        });
      },
      error: (err) => {
        this.procesando.set(false);
        this.errorMensaje.set(mensajeError(err, 'No pudimos cambiar el estado de la encuesta.'));
      },
    });
  }

  protected publicar(datos: Encuesta): void {
    this.aplicarCambio(this.encuestasService.publicarEncuesta(datos.id), 'Encuesta publicada');
  }

  protected volverABorrador(datos: Encuesta): void {
    this.aplicarCambio(this.encuestasService.volverABorrador(datos.id), 'Encuesta movida a borrador');
  }

  protected inactivar(datos: Encuesta): void {
    this.aplicarCambio(this.encuestasService.desactivarEncuesta(datos.id), 'Encuesta inactivada');
  }

  protected reactivar(datos: Encuesta): void {
    this.aplicarCambio(this.encuestasService.reactivarEncuesta(datos.id), 'Encuesta reactivada');
  }

  protected async generarQr(datos: Encuesta): Promise<void> {
    this.qrAbierto.set(true);
    this.qrDataUrl.set(null);
    this.qrLoading.set(true);

    try {
      const url = `${window.location.origin}/user/responder-encuesta/${datos.id}`;
      const dataUrl = await this.qrService.generar(url);
      this.qrDataUrl.set(dataUrl);
    } catch (err) {
      console.error('Error al generar el código QR', err);
      this.errorMensaje.set('No pudimos generar el código QR.');
    } finally {
      this.qrLoading.set(false);
    }
  }

  protected cerrarQr(): void {
    this.qrAbierto.set(false);
    this.qrDataUrl.set(null);
  }

  protected descargarQr(): void {
    const dataUrl = this.qrDataUrl();
    const datos = this.encuesta();
    if (!dataUrl || !datos) return;

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `qr-encuesta-${datos.id}.png`;
    link.click();
  }

  protected letraOpcion(indice: number): string {
    return obtenerLetraOpcion(indice);
  }

  protected etiquetaTipo(tipo: TipoPregunta): string {
    return TIPOS_PREGUNTA.find((item) => item.value === tipo)?.label ?? tipo;
  }

  protected formatDate(iso: string | undefined): string {
    if (!iso) return 'Sin fecha';
    return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
